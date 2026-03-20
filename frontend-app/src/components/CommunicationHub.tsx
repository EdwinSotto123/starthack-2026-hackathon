import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  MessageSquare,
  Send,
  RefreshCw,
  Loader2,
  Inbox,
  UserCircle,
  Clock,
  ExternalLink,
  AlertCircle,
  ChevronRight,
  Zap,
} from 'lucide-react';
import { cn } from '../lib/utils';

const API_BASE =
  (typeof import.meta !== 'undefined' && (import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL) ||
  'https://chainiq-crud-api.azurewebsites.net';

/* ═══════════════════════════════════════════════════════════════════════
   Provider SVG Logos — zero external dependencies
   ═══════════════════════════════════════════════════════════════════════ */

function GmailLogo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48">
      <rect x="5" y="10" width="38" height="28" rx="3" fill="#F6F6F6"/>
      <path d="M5 13l19 12 19-12" fill="none" stroke="#EA4335" strokeWidth="2.5" strokeLinejoin="round"/>
      <path d="M5 38V13" stroke="#4285F4" strokeWidth="2"/>
      <path d="M43 38V13" stroke="#34A853" strokeWidth="2"/>
      <path d="M5 38h38" stroke="#FBBC05" strokeWidth="2"/>
    </svg>
  );
}

function LinkedInLogo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48">
      <rect width="48" height="48" rx="8" fill="#0077B5"/>
      <path fill="#fff" d="M14 20h4v14h-4V20zm2-6.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM22 20h3.8v2h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.7 4.8 6.1V34h-4v-7c0-1.7 0-3.8-2.3-3.8S26 25 26 26.7V34h-4V20z"/>
    </svg>
  );
}

function TeamsLogo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48">
      <rect width="48" height="48" rx="8" fill="#6264A7"/>
      <path fill="#fff" d="M30 16a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>
      <rect x="26" y="23" width="10" height="12" rx="2" fill="#fff" opacity="0.9"/>
      <circle cx="20" cy="17" r="4" fill="#fff"/>
      <rect x="13" y="22" width="14" height="15" rx="2.5" fill="#fff"/>
      <path fill="#6264A7" d="M17 27h6v2h-6zm0 3h4v2h-4z"/>
    </svg>
  );
}

function WhatsAppLogo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48">
      <rect width="48" height="48" rx="8" fill="#25D366"/>
      <path fill="#fff" d="M24 10c-7.7 0-14 6.3-14 14 0 2.5.7 4.8 1.8 6.8L10 38l7.4-1.9c2 1 4.2 1.6 6.6 1.6 7.7 0 14-6.3 14-14S31.7 10 24 10zm7 19.6c-.3.9-1.8 1.7-2.5 1.8-.6.1-1.4.2-4.5-1-4-1.5-6.5-5.5-6.7-5.8-.2-.3-1.6-2.1-1.6-4s1-2.8 1.4-3.2c.4-.4.8-.5 1-.5h.8c.3 0 .6 0 .9.7.3.7 1 2.5 1.1 2.7.1.2.2.4.1.6-.1.2-.2.4-.3.6-.2.2-.4.4-.5.6-.2.2-.4.4-.2.8.2.4 1 1.7 2.2 2.8 1.5 1.3 2.8 1.7 3.2 1.9.4.2.6.2.9-.1.2-.3 1-1.2 1.3-1.6.3-.4.5-.3.9-.2.4.1 2.4 1.1 2.8 1.3.4.2.7.3.8.5.1.2.1 1.2-.2 2.1z"/>
    </svg>
  );
}

function OutlookLogo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48">
      <rect width="48" height="48" rx="8" fill="#0078D4"/>
      <rect x="10" y="12" width="28" height="24" rx="3" fill="#fff"/>
      <path d="M10 15l14 9 14-9" fill="none" stroke="#0078D4" strokeWidth="2"/>
      <ellipse cx="24" cy="26" rx="6" ry="5" fill="#0078D4" opacity="0.15"/>
    </svg>
  );
}

function SlackLogo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48">
      <rect width="48" height="48" rx="8" fill="#4A154B"/>
      <g transform="translate(10,10) scale(0.58)">
        <path fill="#E01E5A" d="M20 0a4 4 0 0 0-4 4v16a4 4 0 1 0 8 0V4a4 4 0 0 0-4-4zm12 16a4 4 0 1 0 0 8h4a4 4 0 1 0 0-8h-4z"/>
        <path fill="#36C5F0" d="M48 20a4 4 0 0 0-4-4H28a4 4 0 1 0 0 8h16a4 4 0 0 0 4-4zM32 32a4 4 0 1 0-8 0v4a4 4 0 1 0 8 0v-4z"/>
        <path fill="#2EB67D" d="M28 48a4 4 0 0 0 4-4V28a4 4 0 1 0-8 0v16a4 4 0 0 0 4 4zM16 32a4 4 0 1 0 0-8h-4a4 4 0 1 0 0 8h4z"/>
        <path fill="#ECB22E" d="M0 28a4 4 0 0 0 4 4h16a4 4 0 1 0 0-8H4a4 4 0 0 0-4 4zm16-12a4 4 0 1 0 8 0v-4a4 4 0 1 0-8 0v4z"/>
      </g>
    </svg>
  );
}

/* Provider configuration */
const PROVIDERS = [
  { id: 'GOOGLE',    name: 'Gmail',    description: 'Connect your Google account to send & receive emails',   logo: GmailLogo,    color: '#EA4335', bgColor: 'bg-red-50',    borderColor: 'border-red-200' },
  { id: 'LINKEDIN',  name: 'LinkedIn', description: 'Send InMail and manage LinkedIn conversations',          logo: LinkedInLogo, color: '#0077B5', bgColor: 'bg-blue-50',   borderColor: 'border-blue-200' },
  { id: 'MICROSOFT', name: 'Outlook',  description: 'Connect your Microsoft 365 / Outlook mailbox',           logo: OutlookLogo,  color: '#0078D4', bgColor: 'bg-sky-50',    borderColor: 'border-sky-200' },
  { id: 'WHATSAPP',  name: 'WhatsApp', description: 'Send and receive WhatsApp Business messages',            logo: WhatsAppLogo, color: '#25D366', bgColor: 'bg-green-50',  borderColor: 'border-green-200' },
  { id: 'SLACK',     name: 'Slack',    description: 'Connect Slack workspace channels and DMs',               logo: SlackLogo,    color: '#4A154B', bgColor: 'bg-purple-50', borderColor: 'border-purple-200' },
  { id: 'TEAMS',     name: 'Teams',    description: 'Microsoft Teams messages and channels',                  logo: TeamsLogo,    color: '#6264A7', bgColor: 'bg-indigo-50', borderColor: 'border-indigo-200' },
];

function getProviderForAccount(acc: Account) {
  const type = (acc.type || '').toUpperCase();
  return PROVIDERS.find(p => type.includes(p.id) || type.includes(p.name.toUpperCase())) || PROVIDERS[0];
}

/* ═══════════════════════════════════════════════════════════════════════ */

interface Account {
  id: string;
  name: string;
  type: string;
  status: string;
  created_at?: string;
}

interface Chat {
  id: string;
  account_id: string;
  name?: string;
  timestamp?: string;
  last_message?: string;
  attendees?: { display_name?: string; identifier?: string }[];
}

interface Message {
  id: string;
  body?: string;
  text?: string;
  from?: { display_name?: string; identifier?: string };
  timestamp?: string;
  date?: string;
  is_sender?: boolean;
}

export default function CommunicationHub() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<string | null>(null);
  const [selectedChat, setSelectedChat] = useState<Chat | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingChats, setLoadingChats] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [error, setError] = useState('');
  const [connectLoading, setConnectLoading] = useState<string | null>(null);
  const [view, setView] = useState<'accounts' | 'chats' | 'messages'>('accounts');
  const [composeText, setComposeText] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => { loadAccounts(); }, []);

  async function loadAccounts() {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/communication/accounts`);
      const data = await res.json();
      const items = Array.isArray(data) ? data : data.items || data.accounts || [];
      setAccounts(items);
    } catch {
      setError('Could not load accounts. Verify Unipile connection.');
    } finally {
      setLoading(false);
    }
  }

  async function loadChats(accountId: string) {
    setSelectedAccount(accountId);
    setLoadingChats(true);
    setView('chats');
    try {
      const res = await fetch(`${API_BASE}/communication/chats?account_id=${encodeURIComponent(accountId)}&limit=30`);
      const data = await res.json();
      const items = Array.isArray(data) ? data : data.items || data.chats || [];
      setChats(items);
    } catch {
      setError('Failed to load conversations.');
    } finally {
      setLoadingChats(false);
    }
  }

  async function loadMessages(chat: Chat) {
    setSelectedChat(chat);
    setLoadingMessages(true);
    setView('messages');
    try {
      const res = await fetch(`${API_BASE}/communication/chat/${encodeURIComponent(chat.id)}/messages`);
      const data = await res.json();
      const items = Array.isArray(data) ? data : data.items || data.messages || [];
      setMessages(items);
    } catch {
      setError('Failed to load messages.');
    } finally {
      setLoadingMessages(false);
    }
  }

  async function handleConnectProvider(providerType: string) {
    setConnectLoading(providerType);
    try {
      const res = await fetch(`${API_BASE}/communication/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: providerType }),
      });
      const data = await res.json();
      const link = data.url || data.object?.url || data.raw?.url || data.raw?.object?.url;
      if (link) {
        window.open(link, '_blank', 'noopener,width=600,height=700');
      } else {
        const detail = data.detail ? (typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail)) : '';
        setError(`Unipile: ${data.error || 'No link returned'}${detail ? ' — ' + detail : ''}`);
      }
    } catch {
      setError('Failed to create connection link.');
    } finally {
      setConnectLoading(null);
    }
  }

  async function handleSendMessage() {
    if (!composeText.trim() || !selectedChat) return;
    setSending(true);
    try {
      await fetch(`${API_BASE}/communication/messages/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: selectedChat.id, text: composeText.trim() }),
      });
      setMessages(prev => [...prev, {
        id: `local-${Date.now()}`,
        body: composeText.trim(),
        is_sender: true,
        timestamp: new Date().toISOString(),
      }]);
      setComposeText('');
    } catch {
      setError('Failed to send message.');
    } finally {
      setSending(false);
    }
  }

  function formatTime(ts?: string) {
    if (!ts) return '';
    try {
      const d = new Date(ts);
      const now = new Date();
      const diff = now.getTime() - d.getTime();
      if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
      if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
      return d.toLocaleDateString();
    } catch {
      return ts;
    }
  }

  const connectedProviderIds = new Set(
    accounts.map(a => getProviderForAccount(a).id)
  );

  return (
    <div className="p-6 h-full">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-display font-bold text-chain-black flex items-center gap-2">
            <MessageSquare className="w-5 h-5 text-chain-red" />
            Communication Hub
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Connect email & messaging — your agent communicates with suppliers directly
          </p>
        </div>
        <button
          onClick={loadAccounts}
          className="px-3 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="mb-4 bg-chain-red/5 border border-chain-red/20 rounded-lg px-4 py-2.5 text-chain-red text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
          <button onClick={() => setError('')} className="ml-auto text-chain-red/60 hover:text-chain-red">&#10005;</button>
        </div>
      )}

      {/* Breadcrumb */}
      <div className="flex items-center gap-1 mb-4 text-xs text-slate-400">
        <button onClick={() => setView('accounts')} className={cn('hover:text-chain-black transition-colors', view === 'accounts' && 'text-chain-black font-semibold')}>
          Accounts
        </button>
        {(view === 'chats' || view === 'messages') && (
          <>
            <ChevronRight className="w-3 h-3" />
            <button onClick={() => selectedAccount && loadChats(selectedAccount)} className={cn('hover:text-chain-black transition-colors', view === 'chats' && 'text-chain-black font-semibold')}>
              Conversations
            </button>
          </>
        )}
        {view === 'messages' && selectedChat && (
          <>
            <ChevronRight className="w-3 h-3" />
            <span className="text-chain-black font-semibold truncate max-w-[200px]">
              {selectedChat.name || selectedChat.attendees?.[0]?.display_name || 'Chat'}
            </span>
          </>
        )}
      </div>

      <AnimatePresence mode="wait">
        {/* ═══ ACCOUNTS VIEW ═══ */}
        {view === 'accounts' && (
          <motion.div key="accounts" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} transition={{ duration: 0.15 }}>
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-6 h-6 animate-spin text-chain-red" />
              </div>
            ) : (
              <>
                {/* Connected Accounts */}
                {accounts.length > 0 && (
                  <div className="mb-8">
                    <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-3">Connected Accounts</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {accounts.map((acc) => {
                        const provider = getProviderForAccount(acc);
                        const Logo = provider.logo;
                        return (
                          <button
                            key={acc.id}
                            onClick={() => loadChats(acc.id)}
                            className={cn('glass-panel p-4 text-left hover:shadow-md transition-all group flex items-center gap-4', provider.borderColor)}
                          >
                            <div className={cn('w-12 h-12 rounded-lg flex items-center justify-center shrink-0', provider.bgColor)}>
                              <Logo size={28} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-chain-black truncate">{acc.name || provider.name}</p>
                              <p className="text-[11px] text-slate-400 truncate">{provider.name} &middot; {acc.type}</p>
                              <span className={cn(
                                'text-[9px] font-bold uppercase mt-1 inline-block',
                                (acc.status === 'OK' || acc.status === 'CONNECTED') ? 'text-jade' : 'text-amber'
                              )}>
                                &#9679; {acc.status || 'Syncing'}
                              </span>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-chain-red transition-colors shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Connect New — Provider cards */}
                <div>
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 mb-3">
                    {accounts.length > 0 ? 'Connect Another Account' : 'Connect Your First Account'}
                  </h3>
                  <p className="text-xs text-slate-400 mb-4">
                    Link your email or messaging account so the ChainIQ agent can communicate with suppliers on your behalf.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {PROVIDERS.map((provider) => {
                      const Logo = provider.logo;
                      const isConnected = connectedProviderIds.has(provider.id);
                      const isLoading = connectLoading === provider.id;
                      return (
                        <div key={provider.id} className={cn(
                          'glass-panel p-5 flex flex-col items-center text-center transition-all',
                          isConnected ? 'opacity-60' : 'hover:shadow-md hover:border-slate-300'
                        )}>
                          <div className={cn('w-14 h-14 rounded-xl flex items-center justify-center mb-3', provider.bgColor)}>
                            <Logo size={32} />
                          </div>
                          <h4 className="text-sm font-bold text-chain-black">{provider.name}</h4>
                          <p className="text-[11px] text-slate-400 mt-1 mb-4 leading-relaxed">{provider.description}</p>
                          {isConnected ? (
                            <span className="text-[10px] font-bold text-jade uppercase tracking-wider">&#10003; Connected</span>
                          ) : (
                            <button
                              onClick={() => handleConnectProvider(provider.id)}
                              disabled={isLoading}
                              className="px-4 py-2 text-xs font-semibold text-white rounded-lg transition-colors flex items-center gap-1.5 disabled:opacity-50"
                              style={{ background: provider.color }}
                            >
                              {isLoading ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <>
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  Connect
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* How it works */}
                <div className="mt-8 glass-panel p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <Zap className="w-4 h-4 text-chain-red" />
                    <h3 className="text-xs font-bold text-chain-black uppercase tracking-wider">How it works</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                    <div>
                      <div className="w-8 h-8 rounded-full bg-chain-red/10 text-chain-red flex items-center justify-center mx-auto mb-2 text-xs font-bold">1</div>
                      <p className="text-xs font-semibold text-chain-black">Connect Account</p>
                      <p className="text-[11px] text-slate-400 mt-1">Click &quot;Connect&quot; and sign in with your provider (Gmail, LinkedIn, etc.)</p>
                    </div>
                    <div>
                      <div className="w-8 h-8 rounded-full bg-chain-red/10 text-chain-red flex items-center justify-center mx-auto mb-2 text-xs font-bold">2</div>
                      <p className="text-xs font-semibold text-chain-black">Agent Accesses Messages</p>
                      <p className="text-[11px] text-slate-400 mt-1">ChainIQ reads your conversations and identifies supplier threads</p>
                    </div>
                    <div>
                      <div className="w-8 h-8 rounded-full bg-chain-red/10 text-chain-red flex items-center justify-center mx-auto mb-2 text-xs font-bold">3</div>
                      <p className="text-xs font-semibold text-chain-black">Automated Communication</p>
                      <p className="text-[11px] text-slate-400 mt-1">The agent sends RFQs, follow-ups, and negotiation messages on your behalf</p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        )}

        {/* ═══ CHATS VIEW ═══ */}
        {view === 'chats' && (
          <motion.div key="chats" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} transition={{ duration: 0.15 }}>
            {loadingChats ? (
              <div className="flex items-center justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-chain-red" /></div>
            ) : chats.length === 0 ? (
              <div className="glass-panel p-12 text-center">
                <Inbox className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <h3 className="text-sm font-semibold text-chain-black">No conversations found</h3>
                <p className="text-xs text-slate-400">This account has no conversations yet.</p>
              </div>
            ) : (
              <div className="glass-panel divide-y divide-slate-100 overflow-hidden">
                {chats.map((chat) => {
                  const chatName = chat.name || chat.attendees?.[0]?.display_name || 'Unknown';
                  return (
                    <button key={chat.id} onClick={() => loadMessages(chat)} className="w-full flex items-center gap-3 p-4 hover:bg-slate-50 transition-colors text-left group">
                      <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                        <UserCircle className="w-5 h-5 text-slate-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-chain-black truncate">{chatName}</p>
                        {chat.last_message && <p className="text-[11px] text-slate-400 truncate mt-0.5">{chat.last_message}</p>}
                      </div>
                      <div className="text-right shrink-0">
                        {chat.timestamp && (
                          <span className="text-[10px] text-slate-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" />{formatTime(chat.timestamp)}
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-chain-red transition-colors mt-1 ml-auto" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}

        {/* ═══ MESSAGES VIEW ═══ */}
        {view === 'messages' && (
          <motion.div key="messages" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} transition={{ duration: 0.15 }}
            className="glass-panel flex flex-col" style={{ height: 'calc(100vh - 240px)' }}>
            {/* Chat header */}
            <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center">
                <UserCircle className="w-5 h-5 text-slate-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-chain-black">
                  {selectedChat?.name || selectedChat?.attendees?.[0]?.display_name || 'Conversation'}
                </p>
                <p className="text-[10px] text-slate-400">
                  {selectedChat?.attendees?.map(a => a.identifier || a.display_name).join(', ') || ''}
                </p>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-5 space-y-3 custom-scrollbar">
              {loadingMessages ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="w-5 h-5 animate-spin text-chain-red" /></div>
              ) : messages.length === 0 ? (
                <div className="text-center py-12">
                  <MessageSquare className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs text-slate-400">No messages in this conversation</p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isSender = msg.is_sender === true;
                  const content = msg.body || msg.text || '';
                  const senderName = msg.from?.display_name || msg.from?.identifier || '';
                  return (
                    <div key={msg.id} className={cn('flex', isSender ? 'justify-end' : 'justify-start')}>
                      <div className={cn(
                        'max-w-[70%] px-4 py-2.5 rounded-2xl text-sm',
                        isSender ? 'bg-chain-red text-white rounded-br-md' : 'bg-slate-100 text-chain-black rounded-bl-md'
                      )}>
                        {!isSender && senderName && <p className="text-[10px] font-semibold text-slate-500 mb-0.5">{senderName}</p>}
                        <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">{content}</p>
                        {(msg.timestamp || msg.date) && (
                          <p className={cn('text-[9px] mt-1', isSender ? 'text-white/60' : 'text-slate-400')}>
                            {formatTime(msg.timestamp || msg.date)}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Compose */}
            <div className="px-5 py-3 border-t border-slate-100 flex items-center gap-2">
              <input
                type="text"
                value={composeText}
                onChange={(e) => setComposeText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
                placeholder="Type a message..."
                className="flex-1 text-sm px-4 py-2 border border-slate-200 rounded-full focus:outline-none focus:ring-2 focus:ring-chain-red/20 focus:border-chain-red bg-slate-50/50 placeholder:text-slate-300"
              />
              <button
                onClick={handleSendMessage}
                disabled={!composeText.trim() || sending}
                className="w-9 h-9 bg-chain-red text-white rounded-full flex items-center justify-center hover:bg-chain-red/90 transition-colors disabled:opacity-40"
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
