import { User as FirebaseUser } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  clampStr,
  db,
  handleFirestoreError,
  OperationType,
  timestampToIso,
} from '../lib/firebase';
import { User, UserProfileRecord, UserRole } from '../types/campus';

function computeInitials(fullName: string, email: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase().slice(0, 4);
  }
  if (parts.length === 1 && parts[0].length >= 2) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (email.slice(0, 2) || 'CU').toUpperCase();
}

function mapProfileDoc(id: string, row: Record<string, unknown>): UserProfileRecord {
  return {
    id,
    email: String(row.email ?? ''),
    fullName: String(row.fullName ?? 'Campus User'),
    role: (String(row.role ?? 'student').toLowerCase() as UserRole) || 'student',
    departmentId: row.departmentId ? String(row.departmentId) : null,
    designation: String(row.designation ?? 'Campus Member'),
    avatarInitials: String(row.avatarInitials ?? 'CU'),
    isActive: row.isActive !== false,
    createdAt: timestampToIso(row.createdAt),
    updatedAt: timestampToIso(row.updatedAt),
  };
}

const inFlightProfileLoads = new Map<string, Promise<User>>();

export const userProfileService = {
  /**
   * Fetches or provisions the authenticated user's Firestore RBAC profile.
   * Roles are strictly governed by Firestore rules:
   * - Bootstrapped admin email initializes as 'admin'.
   * - All other new accounts strictly default to 'student'.
   */
  async fetchOrInitializeCurrentUser(firebaseUser: FirebaseUser): Promise<User> {
    const existingPromise = inFlightProfileLoads.get(firebaseUser.uid);
    if (existingPromise) {
      return existingPromise;
    }

    const loadPromise = this._fetchOrInitializeInternal(firebaseUser).finally(() => {
      inFlightProfileLoads.delete(firebaseUser.uid);
    });
    inFlightProfileLoads.set(firebaseUser.uid, loadPromise);
    return loadPromise;
  },

  async _fetchOrInitializeInternal(firebaseUser: FirebaseUser): Promise<User> {
    if (!firebaseUser.email || !firebaseUser.emailVerified) {
      throw new Error('A verified institutional or Google email is required to access CampusOS.');
    }

    const uid = firebaseUser.uid;
    const normalizedEmail = firebaseUser.email.trim().toLowerCase();
    const profilePath = `user_profiles/${uid}`;
    const profileRef = doc(db, 'user_profiles', uid);

    let snap;
    try {
      snap = await getDoc(profileRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, profilePath);
    }

    let rawData: Record<string, unknown>;

    if (!snap.exists()) {
      const isRootAdmin = normalizedEmail === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
      const rawName = firebaseUser.displayName?.trim() || normalizedEmail.split('@')[0] || 'Campus User';
      const fullName = clampStr(rawName, 120) || 'Campus User';
      const initialRole: UserRole = isRootAdmin ? 'admin' : 'student';
      const initialPayload = {
        email: clampStr(normalizedEmail, 160),
        fullName,
        role: initialRole,
        departmentId: null,
        designation: isRootAdmin ? 'CampusOS Administrator' : 'Enrolled Student',
        avatarInitials: computeInitials(fullName, normalizedEmail),
        isActive: true,
        linkedStudentId: null,
        linkedFacultyId: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(profileRef, initialPayload);
        const createdSnap = await getDoc(profileRef);
        rawData = (createdSnap.data() as Record<string, unknown>) ?? initialPayload;
      } catch (err) {
        // Handle rare concurrent-create race: if profile already exists now, read it
        const retrySnap = await getDoc(profileRef).catch(() => null);
        if (retrySnap && retrySnap.exists()) {
          rawData = retrySnap.data() as Record<string, unknown>;
        } else {
          handleFirestoreError(err, OperationType.CREATE, profilePath);
        }
      }
    } else {
      rawData = snap.data() as Record<string, unknown>;
    }

    const profile = mapProfileDoc(uid, rawData);
    if (!profile.isActive) {
      throw new Error('This account has been deactivated by campus administration.');
    }

    let linkedStudentId = rawData.linkedStudentId ? String(rawData.linkedStudentId) : undefined;
    let linkedFacultyId = rawData.linkedFacultyId ? String(rawData.linkedFacultyId) : undefined;

    if (profile.role === 'student' && !linkedStudentId) {
      try {
        const stuQ = query(
          collection(db, 'students'),
          where('email', '==', normalizedEmail),
          limit(1)
        );
        const stuSnap = await getDocs(stuQ);
        if (!stuSnap.empty) {
          const stuDoc = stuSnap.docs[0];
          const stuData = stuDoc.data() as Record<string, unknown>;
          linkedStudentId = stuDoc.id;

          if (!stuData.userId) {
            await updateDoc(doc(db, 'students', stuDoc.id), {
              userId: uid,
              updatedAt: serverTimestamp(),
            });
          }

          await updateDoc(profileRef, {
            linkedStudentId: stuDoc.id,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        // Non-fatal if student directory record hasn't been added by faculty yet
        console.warn('Student auto-link skipped:', err);
      }
    } else if (profile.role === 'faculty' && !linkedFacultyId) {
      try {
        const facQ = query(
          collection(db, 'faculty'),
          where('email', '==', normalizedEmail),
          limit(1)
        );
        const facSnap = await getDocs(facQ);
        if (!facSnap.empty) {
          const facDoc = facSnap.docs[0];
          const facData = facDoc.data() as Record<string, unknown>;
          linkedFacultyId = facDoc.id;

          if (!facData.userId) {
            await updateDoc(doc(db, 'faculty', facDoc.id), {
              userId: uid,
              updatedAt: serverTimestamp(),
            });
          }

          await updateDoc(profileRef, {
            linkedFacultyId: facDoc.id,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        console.warn('Faculty auto-link skipped:', err);
      }
    }

    return {
      id: profile.id,
      name: profile.fullName,
      email: profile.email,
      role: profile.role,
      departmentId: profile.departmentId ?? '',
      designation: profile.designation,
      avatarInitials: profile.avatarInitials,
      isActive: profile.isActive,
      linkedStudentId,
      linkedFacultyId,
    };
  },

  async listAllProfiles(): Promise<UserProfileRecord[]> {
    const path = 'user_profiles';
    try {
      const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => mapProfileDoc(d.id, d.data() as Record<string, unknown>));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  },

  async updateUserRoleAndStatus(
    userId: string,
    updates: { role?: UserRole; isActive?: boolean; departmentId?: string | null },
    actor: User
  ): Promise<UserProfileRecord> {
    if (actor.role !== 'admin') {
      throw new Error('Only administrators can modify user roles or activation status.');
    }
    if (userId === actor.id) {
      throw new Error('Administrators cannot change or deactivate their own active account.');
    }

    const path = `user_profiles/${userId}`;
    const ref = doc(db, 'user_profiles', userId);

    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.role !== undefined) payload.role = updates.role;
    if (updates.isActive !== undefined) payload.isActive = updates.isActive;
    if (updates.departmentId !== undefined) payload.departmentId = updates.departmentId;

    try {
      await updateDoc(ref, payload);
      const updatedSnap = await getDoc(ref);
      const updated = mapProfileDoc(
        updatedSnap.id,
        (updatedSnap.data() as Record<string, unknown>) ?? {}
      );

      await addDoc(collection(db, 'activity_logs'), {
        actorUserId: actor.id,
        actorName: clampStr(actor.name, 120),
        actorRole: actor.role,
        action: 'Updated User Role / Status',
        module: 'System',
        details: clampStr(
          `Updated ${updated.email}: role=${updated.role}, active=${updated.isActive}.`,
          600
        ),
        timestamp: serverTimestamp(),
      });

      return updated;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  },
};
