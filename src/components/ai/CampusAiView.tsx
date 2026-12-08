import React, { useEffect, useState } from 'react';
import { Bot, Send, Sparkles, User as UserIcon } from 'lucide-react';
import { CampusDatabase, User } from '../../types/campus';
import {
  CampusAiResponse,
  getSuggestedPromptsForRole,
  queryCampusAi,
} from '../../services/campusAiService';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  response?: CampusAiResponse;
  timestamp: string;
}

export function CampusAiView({ db, user }: { db: CampusDatabase; user: User }) {
  const suggested = getSuggestedPromptsForRole(user.role);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: `Hello ${user.name}. I am Campus AI operating in your ${user.role} workspace. Every answer is computed directly from live CampusOS records stored in this browser.`,
      response: {
        answer: '',
        suggestedFollowUps: suggested,
        dataScopeNote: `Deterministic query engine · ${user.role} permissions active`,
      },
      timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  useEffect(() => {
    setMessages([
      {
        id: `welcome-${user.id}`,
        sender: 'assistant',
        text: `Switched to ${user.role} workspace (${user.name}). Ask a question below and I will aggregate live data from your authorized records.`,
        response: {
          answer: '',
          suggestedFollowUps: getSuggestedPromptsForRole(user.role),
          dataScopeNote: `Deterministic query engine · ${user.role} permissions active`,
        },
        timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  }, [user]);

  const submitQuery = (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;

    const nowTime = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: nowTime,
    };

    const res = queryCampusAi(trimmed, db, user);
    const botMsg: ChatMessage = {
      id: `a-${Date.now() + 1}`,
      sender: 'assistant',
      text: res.answer,
      response: res,
      timestamp: nowTime,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput('');
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <p className="text-xs text-[#A6A1B5]">
          Campus AI · Role-Aware Deterministic Data Assistant
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#F5F3FF]">
          Campus AI Assistant
        </h1>
      </div>

      <div className="rounded-2xl border border-white/[0.08] bg-[#201E2C] flex flex-col h-[620px] shadow-xl shadow-black/20 overflow-hidden">
        {/* Quick Prompts Header */}
        <div className="border-b border-white/[0.08] bg-[#181622] px-5 py-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-[#A6A1B5] flex items-center gap-1.5 mr-1">
            <Sparkles className="h-3.5 w-3.5 text-[#A78BFA]" />
            <span>Suggested:</span>
          </span>
          {suggested.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => submitQuery(prompt)}
              className="rounded-lg border border-white/[0.08] bg-[#292638] px-2.5 py-1 text-xs text-[#C4B5FD] hover:border-[#8B5CF6]/50 hover:text-[#F5F3FF] transition-colors whitespace-nowrap"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.sender === 'assistant' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#A78BFA]/30 bg-gradient-to-br from-[#8B5CF6]/20 to-[#67E8F9]/15 text-[#C4B5FD]">
                  <Bot className="h-4 w-4" />
                </div>
              )}

              <div
                className={`max-w-2xl rounded-2xl p-4 space-y-3 ${
                  msg.sender === 'user'
                    ? 'bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] text-[#12121A] font-medium shadow-md shadow-[#8B5CF6]/20'
                    : 'border border-white/[0.08] bg-[#17161F] text-[#F5F3FF]'
                }`}
              >
                <p className="text-sm whitespace-pre-line leading-relaxed">{msg.text}</p>

                {msg.response?.highlights && msg.response.highlights.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-white/[0.08]">
                    {msg.response.highlights.map((h) => (
                      <div
                        key={h.label}
                        className="rounded-xl bg-[#201E2C] px-3 py-2 border border-white/[0.08]"
                      >
                        <p className="text-[11px] text-[#A6A1B5]">{h.label}</p>
                        <p className="text-sm font-semibold font-mono tabular-nums text-[#67E8F9] mt-0.5">
                          {h.value}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {msg.response?.suggestedFollowUps && msg.response.suggestedFollowUps.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {msg.response.suggestedFollowUps.map((follow) => (
                      <button
                        key={follow}
                        type="button"
                        onClick={() => submitQuery(follow)}
                        className="rounded-lg border border-white/[0.08] bg-[#292638] px-2.5 py-1 text-xs text-[#C4B5FD] hover:border-[#A78BFA]/50 hover:text-[#F5F3FF] transition-colors"
                      >
                        {follow}
                      </button>
                    ))}
                  </div>
                )}

                <div
                  className={`text-[11px] ${
                    msg.sender === 'user' ? 'text-[#12121A]/75' : 'text-[#A6A1B5]/70'
                  }`}
                >
                  {msg.timestamp}
                  {msg.response?.dataScopeNote ? ` · ${msg.response.dataScopeNote}` : ''}
                </div>
              </div>

              {msg.sender === 'user' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-[#292638] text-[#F5F3FF]">
                  <UserIcon className="h-4 w-4" />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitQuery(input);
          }}
          className="border-t border-white/[0.08] bg-[#181622] p-4 flex items-center gap-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask Campus AI about ${user.role} data...`}
            className="flex-1 rounded-xl border border-white/[0.08] bg-[#17161F] px-4 py-2.5 text-sm text-[#F5F3FF] placeholder:text-[#A6A1B5]/60 focus:border-[#A78BFA] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#A78BFA] px-4 py-2.5 text-sm font-semibold text-[#12121A] hover:brightness-110 transition-all whitespace-nowrap shadow-md shadow-[#8B5CF6]/20"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Ask</span>
          </button>
        </form>
      </div>
    </div>
  );
}
