
import { useState, useRef, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router";

import {
    ArrowLeft,
    ArrowUp,
    Square,
    ArrowUpRight,
    Brain,
    Sparkles,
    PanelLeft,
    Plus,
    Search,
    X,
    Check,
    Copy,
    Pencil,
    Trash2,
    FileText,
    Video,
    Loader2,
    BookOpen,
    AlertCircle,
} from "lucide-react";

import ReactMarkdown from "react-markdown";
import api from "../services/api";
import { streamAnswer } from "../services/streamApi";
import SourceCard from "../components/SourceCard";

const iconButton =
    "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white/[0.06] hover:text-slate-100 disabled:opacity-30";

function Chat() {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();

    const videoRecordId = searchParams.get("videoRecordId");

    const streamRef = useRef(null);
    const [streamStatus, setStreamStatus] = useState("");
    const bottomRef = useRef(null);
    const inputRef = useRef(null);

    const [question, setQuestion] = useState("");
    const [messages, setMessages] = useState([]);
    const [conversations, setConversations] = useState([]);
    const [conversationId, setConversationId] = useState(null);

    const [selectedVideo, setSelectedVideo] = useState(null);

    const [initializing, setInitializing] = useState(true);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [mobileSidebar, setMobileSidebar] = useState(false);
    const [historySearch, setHistorySearch] = useState("");

    const [editingId, setEditingId] = useState(null);
    const [editingTitle, setEditingTitle] = useState("");

    const [copiedIndex, setCopiedIndex] = useState(null);
    const [openingId, setOpeningId] = useState(null);
    const [deletingId, setDeletingId] = useState(null);
    const [renaming, setRenaming] = useState(false);

    const busy =
        loading ||
        initializing ||
        Boolean(openingId) ||
        Boolean(deletingId);

    const blocked =
        busy || Boolean(videoRecordId && !selectedVideo);

    const isEmpty = messages.length === 0;

    // Scroll to the latest message
    useEffect(() => {
        bottomRef.current?.scrollIntoView({
            behavior: loading ? "instant" : "smooth",
            block: "end",
        });
    }, [messages, loading]);

    // Automatically resize the composer
    useEffect(() => {
        const input = inputRef.current;

        if (!input) return;

        input.style.height = "auto";
        input.style.height = `${Math.min(input.scrollHeight, 160)}px`;
    }, [question, messages.length, initializing]);

    // Reset copy feedback
    useEffect(() => {
        if (copiedIndex === null) return;

        const timeout = setTimeout(() => {
            setCopiedIndex(null);
        }, 1800);

        return () => clearTimeout(timeout);
    }, [copiedIndex]);

    // Close mobile sidebar using Escape
    useEffect(() => {
        const handleEscape = (e) => {
            if (e.key === "Escape") {
                setMobileSidebar(false);
            }
        };

        window.addEventListener("keydown", handleEscape);

        return () =>
            window.removeEventListener("keydown", handleEscape);
    }, []);

    // Initialize chat
    useEffect(() => {
        let cancelled = false;
        setLoading(false);

        const initializeChat = async () => {
            try {
                setInitializing(true);
                setError("");
                setMessages([]);
                setQuestion("");
                setConversationId(null);
                setSelectedVideo(null);

                const response = await api.get("/conversations");

                if (cancelled) return;

                const list = response.data.conversations || [];

                setConversations(list);

                // Video-specific conversation
                if (videoRecordId) {
                    const videoResponse = await api.get("/youtube");

                    if (cancelled) return;

                    const video = videoResponse.data.videos?.find(
                        (item) =>
                            item._id === videoRecordId &&
                            item.status === "completed"
                    );

                    if (!video) {
                        setError("This video is unavailable.");
                        return;
                    }

                    setSelectedVideo(video);
                    return;
                }

                // Restore latest conversation
                if (list.length === 0) return;

                const latest = list[0];

                const chatResponse = await api.get(
                    `/conversations/${latest._id}`
                );

                if (cancelled) return;

                setConversationId(latest._id);
                setMessages(chatResponse.data.messages || []);
            } catch (error) {
                if (!cancelled) {
                    setError(
                        error.response?.data?.message ||
                        "Failed to initialize chat."
                    );
                }
            } finally {
                if (!cancelled) {
                    setInitializing(false);
                }
            }
        };

        initializeChat();

        return () => {
            cancelled = true;
            streamRef.current?.abort();
            streamRef.current = null;
        };
    }, [videoRecordId]);

    // Fetch conversation history
    const loadConversations = async () => {
        try {
            const response = await api.get("/conversations");

            setConversations(response.data.conversations || []);
        } catch {
            setError("Unable to refresh conversation history.");
        }
    };

    // Open conversation
    const openConversation = async (id) => {
        if (busy || videoRecordId || renaming) return;

        try {
            setOpeningId(id);
            setError("");

            const response = await api.get(`/conversations/${id}`);

            setConversationId(id);
            setMessages(response.data.messages || []);
            setQuestion("");
            setCopiedIndex(null);
            setMobileSidebar(false);
        } catch {
            setError("Could not open this conversation.");
        } finally {
            setOpeningId(null);
        }
    };

    // Rename conversation
    const renameConversation = async (id) => {
        if (!editingTitle.trim() || renaming || busy) return;

        try {
            setRenaming(true);

            await api.patch(`/conversations/${id}`, {
                title: editingTitle.trim(),
            });

            setEditingId(null);
            setEditingTitle("");

            await loadConversations();
        } catch {
            setError("Could not rename conversation.");
        } finally {
            setRenaming(false);
        }
    };

    // Delete conversation
    const deleteConversation = async (id) => {
        if (busy || renaming) return;

        const confirmed = window.confirm(
            "Delete this conversation permanently?"
        );

        if (!confirmed) return;

        try {
            setDeletingId(id);
            setError("");

            await api.delete(`/conversations/${id}`);

            setConversations((prev) =>
                prev.filter((item) => item._id !== id)
            );

            if (conversationId === id) {
                setConversationId(null);
                setMessages([]);
                setQuestion("");
                setCopiedIndex(null);
            }
        } catch {
            setError("Could not delete conversation.");
        } finally {
            setDeletingId(null);
        }
    };

    // Send message
    const handleSend = async (e) => {
        e?.preventDefault();
        const userQuestion = question.trim();
        if (!userQuestion || blocked || streamRef.current) return;
        const controller = new AbortController();
        streamRef.current = controller;
        const active = () => streamRef.current === controller;
        const previousMessages = messages;
        setError("");
        setQuestion("");
        setLoading(true);
        setStreamStatus("Connecting...");
        setMessages(prev => [...prev, { role: "user", content: userQuestion },
        { role: "assistant", content: "", sources: [], streaming: true }]);
        try {
            const data = await streamAnswer({
                question: userQuestion, conversationId,
                ...(videoRecordId ? { videoRecordId } : {})
            }, event => {
                if (!active()) return;
                if (event.type === "status") setStreamStatus(event.message);
                if (event.type === "chunk") {
                    setMessages(prev => prev.map((message, index) => index === prev.length - 1
                        ? { ...message, content: message.content + event.content } : message));
                }
                if (event.type === "done") {
                    setConversationId(event.conversationId);
                    setMessages(prev => prev.map((message, index) => index === prev.length - 1
                        ? { role: "assistant", content: event.answer, sources: event.sources || [] } : message));
                }
            }, controller.signal);
            if (active() && data) await loadConversations();
        } catch (error) {
            if (!active()) return;
            setMessages(previousMessages);
            setQuestion(userQuestion);
            setError(controller.signal.aborted ? "Generation stopped. Check history if it completed just before stopping." : error.message || "Generation failed. Check history before retrying.");
        } finally {
            if (active()) {
                streamRef.current = null;
                setLoading(false);
                setStreamStatus("");
            }
        }
    };

    // Start new conversation
    const startNewChat = () => {
        if (busy || renaming) return;

        setMessages([]);
        setQuestion("");
        setError("");
        setConversationId(null);
        setCopiedIndex(null);
        setMobileSidebar(false);

        inputRef.current?.focus();
    };

    // Copy response
    const copyResponse = async (content, index) => {
        try {
            await navigator.clipboard.writeText(content);
            setCopiedIndex(index);
        } catch {
            setError("Could not copy the response.");
        }
    };

    const suggestions = videoRecordId
        ? [
            {
                icon: FileText,
                label: "Summarize this video",
                prompt: "Summarize this video",
            },
            {
                icon: Brain,
                label: "Explain the key concepts",
                prompt:
                    "Explain the important concepts from this video",
            },
            {
                icon: BookOpen,
                label: "Create revision notes",
                prompt: "Create revision notes from this video",
            },
        ]
        : [
            {
                icon: Brain,
                label: "Recall something I've learned",
                prompt:
                    "Explain JavaScript concepts from my saved knowledge",
            },
            {
                icon: Video,
                label: "Revisit my saved videos",
                prompt:
                    "What have I learned from my YouTube videos?",
            },
            {
                icon: BookOpen,
                label: "Connect my knowledge",
                prompt:
                    "Find connections between my notes, PDFs and videos",
            },
        ];

    const filteredConversations = conversations.filter((item) =>
        (item.title || "Untitled conversation")
            .toLowerCase()
            .includes(historySearch.trim().toLowerCase())
    );

    const currentTitle = conversations.find(
        (item) => item._id === conversationId
    )?.title;

    // Shared message composer
    const renderComposer = () => (
        <div className="w-full">

            <form
                onSubmit={handleSend}
                className="rounded-[20px] border border-slate-700/70 bg-[#161D2B] px-4 pb-3 pt-2 shadow-lg shadow-black/10 transition focus-within:border-indigo-400/60"
            >

                <textarea
                    ref={inputRef}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyDown={(e) => {
                        if (
                            e.key === "Enter" &&
                            !e.shiftKey &&
                            !e.nativeEvent.isComposing
                        ) {
                            e.preventDefault();
                            handleSend(e);
                        }
                    }}
                    disabled={blocked}
                    rows={2}
                    aria-label="Ask your knowledge"
                    placeholder={
                        videoRecordId
                            ? "Ask anything about this video..."
                            : "Ask anything about your knowledge..."
                    }
                    className="block min-h-[50px] max-h-40 w-full resize-none bg-transparent px-1 py-3 text-[15px] leading-6 text-slate-100 outline-none placeholder:text-slate-500 disabled:opacity-50"
                />

                <div className="flex items-center justify-between gap-3">

                    <div className="flex items-center gap-2 px-1 text-xs text-slate-400">

                        {videoRecordId ? (
                            <Video size={15} className="text-red-400" />
                        ) : (
                            <Brain size={16} className="text-indigo-400" />
                        )}

                        {videoRecordId
                            ? "Selected video"
                            : "Personal knowledge"}

                    </div>

                    <button
                        type={loading ? "button" : "submit"}
                        onClick={loading ? () => streamRef.current?.abort() : undefined}
                        disabled={!loading && (blocked || !question.trim())}
                        aria-label={loading ? "Stop generating" : "Send message"}
                        className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 text-white transition hover:bg-indigo-400 active:scale-95 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-500"
                    >
                        {loading ? (
                            <Square size={17} fill="currentColor" />
                        ) : (
                            <ArrowUp size={21} strokeWidth={2.5} />
                        )}
                    </button>

                </div>

            </form>

            <p className="mt-3 text-center text-[11px] leading-5 text-slate-600">
                RecallIt can make mistakes. Verify important information
                with its sources.
            </p>

        </div>
    );

    return (
        <div className="fixed inset-0 z-50 flex overflow-hidden bg-[#0D121C] text-slate-100">

            {/* Mobile sidebar backdrop */}
            {mobileSidebar && (
                <button
                    aria-label="Close sidebar"
                    onClick={() => setMobileSidebar(false)}
                    className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm md:hidden"
                />
            )}

            {/* =====================================
                SIDEBAR
            ====================================== */}

            <aside
                className={`
                    ${mobileSidebar ? "flex" : "hidden"}
                    ${sidebarOpen ? "md:flex" : "md:hidden"}
                    fixed inset-y-0 left-0 z-40
                    w-[252px] shrink-0 flex-col
                    border-r border-white/[0.05]
                    bg-[#090E17]
                    md:relative
                `}
            >

                {/* Brand */}
                <div className="flex h-[72px] shrink-0 items-center justify-between px-5">

                    <button
                        onClick={() => navigate("/dashboard")}
                        className="flex items-center gap-2.5"
                    >

                        <Brain
                            size={25}
                            strokeWidth={1.7}
                            className="text-indigo-400"
                        />

                        <span className="text-xl font-semibold tracking-tight">
                            recallit<span className="text-indigo-400">.</span>
                        </span>

                    </button>

                    <button
                        onClick={() => {
                            setSidebarOpen(false);
                            setMobileSidebar(false);
                        }}
                        aria-label="Collapse sidebar"
                        className={iconButton}
                    >
                        <PanelLeft size={18} />
                    </button>

                </div>

                {/* New conversation */}
                <div className="px-4 pt-2">

                    <button
                        onClick={startNewChat}
                        disabled={busy || renaming}
                        className="flex w-full items-center justify-between rounded-lg bg-indigo-500/10 px-3.5 py-3 text-sm font-medium text-indigo-300 transition hover:bg-indigo-500/15 disabled:opacity-40"
                    >

                        <span className="flex items-center gap-2.5">
                            <Plus size={18} />
                            New chat
                        </span>

                        <ArrowUpRight size={14} />

                    </button>

                    {/* History search */}
                    <div className="mt-5 flex items-center gap-2.5 px-2">

                        <Search
                            size={16}
                            className="shrink-0 text-slate-500"
                        />

                        <input
                            value={historySearch}
                            onChange={(e) =>
                                setHistorySearch(e.target.value)
                            }
                            placeholder="Search conversations"
                            aria-label="Search conversations"
                            className="min-w-0 flex-1 bg-transparent py-2 text-xs text-slate-300 outline-none placeholder:text-slate-600"
                        />

                        {historySearch && (
                            <button
                                onClick={() => setHistorySearch("")}
                                aria-label="Clear search"
                                className="text-slate-500 hover:text-white"
                            >
                                <X size={14} />
                            </button>
                        )}

                    </div>

                </div>

                {/* Conversation history */}
                <div className="mt-7 min-h-0 flex-1 overflow-y-auto px-3">

                    <div className="mb-3 flex items-center justify-between px-3">

                        <p className="text-[11px] font-medium text-slate-500">
                            Conversations
                        </p>

                        <span className="text-[10px] text-slate-600">
                            {conversations.length}
                        </span>

                    </div>

                    {videoRecordId && (
                        <p className="px-3 pb-4 text-xs leading-5 text-slate-500">
                            Return to general chat to open previous
                            conversations.
                        </p>
                    )}

                    {filteredConversations.length === 0 && (
                        <p className="px-3 py-5 text-xs leading-5 text-slate-600">
                            {historySearch
                                ? "No matching conversations."
                                : "Your conversations will appear here."}
                        </p>
                    )}

                    {filteredConversations.map((item) => (
                        <div
                            key={item._id}
                            className={`group mb-1 flex min-w-0 items-center gap-1 rounded-lg px-2 py-1 transition ${conversationId === item._id
                                ? "bg-white/[0.07] text-slate-100"
                                : "text-slate-400 hover:bg-white/[0.035]"
                                }`}
                        >

                            {editingId === item._id ? (

                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        renameConversation(item._id);
                                    }}
                                    className="flex min-w-0 flex-1 items-center"
                                >

                                    <input
                                        autoFocus
                                        value={editingTitle}
                                        onChange={(e) =>
                                            setEditingTitle(e.target.value)
                                        }
                                        aria-label="Conversation title"
                                        className="min-w-0 flex-1 bg-transparent px-1 py-2 text-sm text-white outline-none"
                                    />

                                    <button
                                        type="submit"
                                        disabled={renaming || busy}
                                        aria-label="Save title"
                                        className="p-2 text-emerald-400 disabled:opacity-40"
                                    >
                                        {renaming ? (
                                            <Loader2
                                                size={14}
                                                className="animate-spin"
                                            />
                                        ) : (
                                            <Check size={15} />
                                        )}
                                    </button>

                                    <button
                                        type="button"
                                        disabled={renaming}
                                        onClick={() => setEditingId(null)}
                                        aria-label="Cancel rename"
                                        className="p-2 text-slate-500"
                                    >
                                        <X size={15} />
                                    </button>

                                </form>

                            ) : (

                                <>

                                    <button
                                        onClick={() =>
                                            openConversation(item._id)
                                        }
                                        disabled={
                                            busy ||
                                            renaming ||
                                            Boolean(videoRecordId)
                                        }
                                        title={item.title}
                                        className="min-w-0 flex-1 truncate px-1.5 py-2.5 text-left text-[13px] disabled:opacity-40"
                                    >
                                        {item.title || "Untitled conversation"}
                                    </button>

                                    {openingId === item._id ? (

                                        <Loader2
                                            size={15}
                                            className="animate-spin text-indigo-400"
                                        />

                                    ) : (

                                        <div className="flex shrink-0 items-center md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">

                                            <button
                                                disabled={busy || renaming}
                                                onClick={() => {
                                                    setEditingId(item._id);
                                                    setEditingTitle(
                                                        item.title || ""
                                                    );
                                                }}
                                                aria-label="Rename conversation"
                                                className="p-1.5 text-slate-500 hover:text-white disabled:opacity-30"
                                            >
                                                <Pencil size={13} />
                                            </button>

                                            <button
                                                disabled={busy || renaming}
                                                onClick={() =>
                                                    deleteConversation(item._id)
                                                }
                                                aria-label="Delete conversation"
                                                className="p-1.5 text-slate-500 hover:text-red-400 disabled:opacity-30"
                                            >
                                                {deletingId === item._id ? (
                                                    <Loader2
                                                        size={13}
                                                        className="animate-spin"
                                                    />
                                                ) : (
                                                    <Trash2 size={13} />
                                                )}
                                            </button>

                                        </div>

                                    )}

                                </>

                            )}

                        </div>
                    ))}

                </div>

                {/* Sidebar footer */}
                <div className="shrink-0 border-t border-white/[0.05] p-4">

                    <button
                        onClick={() => navigate("/dashboard")}
                        className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-xs text-slate-400 transition hover:bg-white/[0.04] hover:text-white"
                    >
                        <ArrowLeft size={17} />
                        Back to workspace
                    </button>

                    <div className="mt-2 flex items-center gap-2 px-2 py-2">

                        <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />

                        <span className="text-[10px] text-slate-600">
                            Your personal knowledge assistant
                        </span>

                    </div>

                </div>

            </aside>

            {/* =====================================
                MAIN CHAT AREA
            ====================================== */}

            <main className="flex min-w-0 flex-1 flex-col">

                {/* Header */}
                <header className="flex h-[68px] shrink-0 items-center justify-between gap-4 border-b border-white/[0.035] px-4 sm:px-7">

                    <div className="flex min-w-0 items-center gap-3">

                        <button
                            onClick={() => setMobileSidebar(true)}
                            aria-label="Open sidebar"
                            className={`${iconButton} md:hidden`}
                        >
                            <PanelLeft size={20} />
                        </button>

                        {!sidebarOpen && (
                            <button
                                onClick={() => setSidebarOpen(true)}
                                aria-label="Expand sidebar"
                                className={`${iconButton} hidden md:flex`}
                            >
                                <PanelLeft size={20} />
                            </button>
                        )}

                        <div className="min-w-0">

                            <p className="truncate text-sm font-medium text-slate-200">
                                {videoRecordId
                                    ? "Video conversation"
                                    : currentTitle || "Knowledge chat"}
                            </p>

                            <div className="mt-1 flex items-center gap-1.5">

                                <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />

                                <span className="text-[11px] text-slate-500">
                                    {videoRecordId
                                        ? "Video transcript context"
                                        : "Personal knowledge base"}
                                </span>

                            </div>

                        </div>

                    </div>

                    <button
                        onClick={startNewChat}
                        disabled={busy || renaming}
                        aria-label="New conversation"
                        title="New conversation"
                        className={iconButton}
                    >
                        <Plus size={21} />
                    </button>

                </header>

                {/* =====================================
                    VIDEO CONTEXT
                ====================================== */}

                {selectedVideo && (
                    <div className="shrink-0 border-b border-white/[0.05] px-5 py-3">

                        <div className="mx-auto flex max-w-[780px] items-center gap-3">

                            <img
                                src={
                                    selectedVideo.thumbnail ||
                                    `https://img.youtube.com/vi/${selectedVideo.videoId}/hqdefault.jpg`
                                }
                                alt=""
                                className="aspect-video w-20 shrink-0 rounded-lg object-cover"
                            />

                            <div className="min-w-0 flex-1">

                                <p className="mb-1 flex items-center gap-1.5 text-[10px] font-medium text-red-400">
                                    <Video size={12} />
                                    VIDEO CONTEXT
                                </p>

                                <p className="truncate text-sm font-medium text-slate-200">
                                    {selectedVideo.title}
                                </p>

                                <p className="mt-1 text-[11px] text-slate-500">
                                    Searching this video's transcript
                                </p>

                            </div>

                            {selectedVideo.videoUrl && (
                                <a
                                    href={selectedVideo.videoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label="Watch original video"
                                    className={iconButton}
                                >
                                    <ArrowUpRight size={18} />
                                </a>
                            )}

                            <button
                                onClick={() => navigate("/youtube")}
                                disabled={busy}
                                aria-label="Return to video library"
                                className={iconButton}
                            >
                                <X size={18} />
                            </button>

                        </div>

                    </div>
                )}

                {/* =====================================
                    SCROLLABLE CHAT CONTENT
                ====================================== */}

                <div className="min-h-0 flex-1 overflow-y-auto">

                    {initializing ? (

                        <div className="flex h-full items-center justify-center gap-3 text-sm text-slate-400">

                            <Loader2
                                size={20}
                                className="animate-spin text-indigo-400"
                            />

                            Loading your knowledge...

                        </div>

                    ) : isEmpty ? (

                        /* =====================================
                            WELCOME SCREEN
                        ====================================== */

                        <div className="mx-auto flex min-h-full w-full max-w-[740px] flex-col justify-center px-5 py-12 sm:px-8">

                            <div className="mb-8">

                                <div className="mb-6 flex items-center gap-2">

                                    <Sparkles
                                        size={25}
                                        strokeWidth={1.6}
                                        className="text-indigo-400"
                                    />

                                    <span className="text-xs font-medium tracking-wide text-indigo-300">
                                        YOUR KNOWLEDGE, CONNECTED
                                    </span>

                                </div>

                                <h1 className="text-3xl font-semibold leading-tight tracking-[-0.035em] text-slate-100 sm:text-[38px]">

                                    {videoRecordId
                                        ? "Go beyond watching."
                                        : "What would you like to explore?"}

                                </h1>

                                <p className="mt-3 max-w-lg text-sm leading-7 text-slate-400">

                                    {videoRecordId
                                        ? "Explore important concepts, revisit key moments and ask questions about this video."
                                        : "Find answers across your notes, documents and videos. Everything you've learned, in one place."}

                                </p>

                            </div>

                            {/* Welcome composer */}
                            {renderComposer()}

                            {/* Suggested questions */}
                            <div className="mt-8">

                                <p className="mb-4 text-xs text-slate-500">
                                    A few things you can ask
                                </p>

                                <div className="flex flex-wrap gap-2">

                                    {suggestions.map((item) => {
                                        const Icon = item.icon;

                                        return (
                                            <button
                                                key={item.label}
                                                disabled={blocked}
                                                onClick={() => {
                                                    setQuestion(item.prompt);
                                                    inputRef.current?.focus();
                                                }}
                                                className="group flex items-center gap-2 rounded-lg border border-slate-800 px-3 py-2.5 text-xs text-slate-400 transition hover:border-indigo-400/30 hover:bg-indigo-500/5 hover:text-indigo-200 disabled:opacity-40"
                                            >

                                                <Icon
                                                    size={15}
                                                    className="text-slate-500 group-hover:text-indigo-400"
                                                />

                                                {item.label}

                                                <ArrowUpRight
                                                    size={12}
                                                    className="text-slate-600 group-hover:text-indigo-300"
                                                />

                                            </button>
                                        );
                                    })}

                                </div>

                            </div>

                            {error && (
                                <div
                                    role="alert"
                                    className="mt-5 flex items-start gap-2 text-sm text-red-400"
                                >

                                    <AlertCircle
                                        size={17}
                                        className="mt-0.5 shrink-0"
                                    />

                                    <p className="flex-1">{error}</p>

                                    <button
                                        onClick={() => setError("")}
                                        aria-label="Dismiss error"
                                    >
                                        <X size={16} />
                                    </button>

                                </div>
                            )}

                        </div>

                    ) : (

                        /* =====================================
                            ACTIVE CONVERSATION
                        ====================================== */

                        <div className="mx-auto w-full max-w-[800px] px-5 pb-8 pt-9 sm:px-9">

                            {messages.map((message, index) => {

                                const isUser = message.role === "user";

                                if (isUser) {
                                    return (
                                        <div
                                            key={index}
                                            className="mb-9 flex justify-end"
                                        >

                                            <div className="max-w-[85%] rounded-[20px] rounded-br-md bg-[#202838] px-5 py-3.5">

                                                <p className="whitespace-pre-wrap break-words text-[15px] leading-7 text-slate-100">
                                                    {message.content}
                                                </p>

                                            </div>

                                        </div>
                                    );
                                }

                                return (
                                    <article
                                        key={index}
                                        className="mb-12 min-w-0"
                                    >

                                        {/* Assistant identity */}
                                        <div className="mb-5 flex items-center gap-2.5">

                                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10">

                                                <Brain
                                                    size={20}
                                                    strokeWidth={1.7}
                                                    className="text-indigo-400"
                                                />

                                            </div>

                                            <span className="text-sm font-semibold text-slate-200">
                                                RecallIt
                                            </span>

                                        </div>

                                        {/* AI response */}
                                        <div className="
                                            break-words
                                            text-[15px]
                                            leading-[1.85]
                                            text-slate-300

                                            [&_p]:mb-4

                                            [&_h1]:mb-4
                                            [&_h1]:mt-7
                                            [&_h1]:text-2xl
                                            [&_h1]:font-semibold
                                            [&_h1]:text-slate-100

                                            [&_h2]:mb-3
                                            [&_h2]:mt-7
                                            [&_h2]:text-xl
                                            [&_h2]:font-semibold
                                            [&_h2]:text-slate-100

                                            [&_h3]:mb-3
                                            [&_h3]:mt-5
                                            [&_h3]:text-base
                                            [&_h3]:font-semibold
                                            [&_h3]:text-slate-100

                                            [&_strong]:font-semibold
                                            [&_strong]:text-slate-100

                                            [&_ul]:mb-4
                                            [&_ul]:list-disc
                                            [&_ul]:space-y-2
                                            [&_ul]:pl-6

                                            [&_ol]:mb-4
                                            [&_ol]:list-decimal
                                            [&_ol]:space-y-2
                                            [&_ol]:pl-6

                                            [&_a]:text-indigo-300
                                            [&_a]:underline

                                            [&_blockquote]:my-5
                                            [&_blockquote]:border-l-2
                                            [&_blockquote]:border-indigo-400/50
                                            [&_blockquote]:pl-4
                                            [&_blockquote]:text-slate-400

                                            [&_code]:rounded
                                            [&_code]:bg-white/[0.06]
                                            [&_code]:px-1.5
                                            [&_code]:py-0.5
                                            [&_code]:text-indigo-200

                                            [&_pre]:my-5
                                            [&_pre]:overflow-x-auto
                                            [&_pre]:rounded-xl
                                            [&_pre]:border
                                            [&_pre]:border-slate-800
                                            [&_pre]:bg-[#080C14]
                                            [&_pre]:p-5

                                            [&_pre_code]:bg-transparent
                                            [&_pre_code]:p-0

                                            [&_hr]:my-6
                                            [&_hr]:border-slate-800
                                        ">

                                            <ReactMarkdown>
                                                {message.content || (message.streaming ? streamStatus : "")}
                                            </ReactMarkdown>

                                        </div>

                                        {/* =====================================
                                            SOURCES
                                        ====================================== */}

                                        {message.sources?.length > 0 && (
                                            <section className="mt-7 border-t border-white/[0.05] pt-5">

                                                <div className="mb-4 flex items-center gap-2">

                                                    <BookOpen
                                                        size={15}
                                                        className="text-indigo-400"
                                                    />

                                                    <span className="text-xs font-medium text-slate-400">
                                                        Referenced knowledge
                                                    </span>

                                                    <span className="text-[11px] text-slate-600">
                                                        · {message.sources.length} sources
                                                    </span>

                                                </div>

                                                <div className="flex flex-wrap gap-2.5">

                                                    {message.sources.map(
                                                        (source, i) => (
                                                            <SourceCard
                                                                key={`${source.sourceType}-${source.sourceNumber}-${i}`}
                                                                source={source}
                                                            />
                                                        )
                                                    )}

                                                </div>

                                            </section>
                                        )}

                                        {/* Response actions */}
                                        <div className="mt-5 flex items-center gap-4">

                                            <button
                                                disabled={message.streaming}
                                                onClick={() =>
                                                    copyResponse(
                                                        message.content,
                                                        index
                                                    )
                                                }
                                                className="flex items-center gap-2 text-xs text-slate-500 transition hover:text-slate-200"
                                            >

                                                {copiedIndex === index ? (
                                                    <>
                                                        <Check
                                                            size={14}
                                                            className="text-emerald-400"
                                                        />
                                                        Copied
                                                    </>
                                                ) : (
                                                    <>
                                                        <Copy size={14} />
                                                        Copy response
                                                    </>
                                                )}

                                            </button>

                                        </div>

                                    </article>
                                );
                            })}

                            {/* Loading response */}
                            {loading && !messages.some(message => message.streaming) && (
                                <div
                                    role="status"
                                    className="mb-8 flex items-start gap-3"
                                >

                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10">

                                        <Brain
                                            size={20}
                                            className="animate-pulse text-indigo-400"
                                        />

                                    </div>

                                    <div className="pt-1">

                                        <p className="text-sm font-medium text-slate-300">
                                            Searching your knowledge
                                        </p>

                                        <div className="mt-3 flex items-center gap-1.5">

                                            {[0, 1, 2].map((item) => (
                                                <span
                                                    key={item}
                                                    style={{
                                                        animationDelay:
                                                            `${item * 150}ms`,
                                                    }}
                                                    className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-400"
                                                />
                                            ))}

                                        </div>

                                    </div>

                                </div>
                            )}

                            {/* Error message */}
                            {error && (
                                <div
                                    role="alert"
                                    className="mb-5 flex items-start gap-3 rounded-lg bg-red-500/5 px-4 py-3 text-sm text-red-400"
                                >

                                    <AlertCircle
                                        size={17}
                                        className="mt-0.5 shrink-0"
                                    />

                                    <p className="flex-1">{error}</p>

                                    <button
                                        onClick={() => setError("")}
                                        aria-label="Dismiss error"
                                    >
                                        <X size={16} />
                                    </button>

                                </div>
                            )}

                            <div ref={bottomRef} />

                        </div>

                    )}

                </div>

                {/* =====================================
                    BOTTOM MESSAGE COMPOSER
                ====================================== */}

                {!initializing && !isEmpty && (
                    <div className="shrink-0 bg-[#0D121C] px-5 pb-5 pt-3 sm:px-9">

                        <div className="mx-auto w-full max-w-[740px]">
                            {renderComposer()}
                        </div>

                    </div>
                )}

            </main>

        </div>
    );
}

export default Chat;
