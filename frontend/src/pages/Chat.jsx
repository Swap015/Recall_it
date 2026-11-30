
import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router";
import {
    Send,
    Bot,
    User,
    FileText,
    Loader2,
    Sparkles,
    Brain,
    ArrowLeft,
    Plus,
    Command,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import api from "../services/api";

function Chat() {
    const navigate = useNavigate();
    const bottomRef = useRef(null);

    const [question, setQuestion] = useState("");
    const [messages, setMessages] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [conversationId, setConversationId] = useState(null);

    useEffect(() => {

        const loadLatestConversation = async () => {
            try {
                const response = await api.get("/conversations");

                const conversations = response.data.conversations || [];

                if (conversations.length === 0) return;

                const latestConversation = conversations[0];

                const chatResponse = await api.get(
                    `/conversations/${latestConversation._id}`
                );

                setConversationId(latestConversation._id);

                setMessages(chatResponse.data.messages || []);
            } catch (error) {
                console.error("Failed to restore chat:", error);
            }
        };

        loadLatestConversation();

    }, []);

    const handleSend = async (e) => {
        e.preventDefault();

        const userQuestion = question.trim();

        if (!userQuestion || loading) return;

        setError("");
        setQuestion("");

        setMessages((prev) => [
            ...prev,
            { role: "user", content: userQuestion },
        ]);

        setLoading(true);

        try {
            const response = await api.post("/documents/ask", {
                question: userQuestion,
                conversationId,
            });

            setConversationId(response.data.conversationId);

            const data = response.data;

            setMessages((prev) => [
                ...prev,
                {
                    role: "assistant",
                    content: data.answer,
                    sources: data.sources || [],
                },
            ]);
        } catch (err) {
            console.error("Chat error:", err.response?.data);

            setError(
                err.response?.data?.message ||
                "Something went wrong. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    const startNewChat = () => {
        if (loading) return;

        setMessages([]);
        setQuestion("");
        setError("");
        setConversationId(null);
    };

    const suggestions = [
        "Explain JavaScript concepts from my notes",
        "Summarize the important things I've learned",
        "Find connections between my topics",
    ];

    return (
        <div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#080B14] text-white">

            {/* Background Decoration */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className="absolute -top-52 left-1/2 h-[450px] w-[650px] -translate-x-1/2 rounded-full bg-indigo-600/10 blur-[130px]" />
                <div className="absolute bottom-0 right-0 h-72 w-72 rounded-full bg-violet-600/5 blur-[100px]" />
            </div>

            {/* Top Navigation */}
            <header className="relative z-10 flex h-[76px] shrink-0 items-center justify-between border-b border-white/[0.07] bg-[#0B0F1A]/80 px-4 backdrop-blur-xl md:px-8">

                {/* Brand */}
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => navigate("/dashboard")}
                        className="group flex items-center gap-2 rounded-xl border border-white/10 bg-white/4 px-3 py-2 text-sm text-slate-400 transition-all hover:border-indigo-400/40 hover:bg-indigo-500/10 hover:text-white"
                    >
                        <ArrowLeft
                            size={16}
                            className="transition-transform group-hover:-translate-x-1"
                        />

                        <span className="sm:hidden">Back</span>
                    </button>

                    <div className="hidden h-7 w-px bg-white/10 sm:block" />

                    <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-400/20 bg-indigo-500/15">
                            <Brain size={19} className="text-indigo-400" />
                        </div>

                        <div>
                            <p className="text-sm font-semibold tracking-wide text-white">
                                RecallIt
                            </p>
                            <p className="text-[10px] tracking-wider text-slate-500">
                                AI KNOWLEDGE SPACE
                            </p>
                        </div>
                    </div>
                </div>

                {/* Right Actions */}
                <div className="flex items-center gap-3">
                    <div className="hidden items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/[0.06] px-3 py-1.5 sm:flex">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        <span className="text-[11px] text-emerald-400">
                            AI Ready
                        </span>
                    </div>

                    <button
                        onClick={startNewChat}
                        disabled={loading}
                        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-40 sm:px-4"
                    >
                        <Plus size={16} />
                        <span className="hidden sm:inline">New chat</span>
                    </button>
                </div>
            </header>

            {/* Chat Workspace */}
            <main className="relative z-10 flex min-h-0 flex-1 flex-col">

                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-4 py-8 md:px-8 ">

                    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col">

                        {/* Empty State */}
                        {messages.length === 0 && (
                            <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">

                                <div className="relative mb-8">
                                    <div className="absolute inset-0 rounded-3xl bg-indigo-500/20 blur-2xl" />

                                    <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl border border-indigo-400/20 bg-gradient-to-br from-indigo-500/20 to-violet-500/10 shadow-2xl shadow-indigo-950/50">
                                        <Sparkles
                                            size={34}
                                            className="text-indigo-300"
                                        />
                                    </div>

                                    <div className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border border-indigo-400/30 bg-[#111629]">
                                        <Brain size={13} className="text-indigo-300" />
                                    </div>
                                </div>

                                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-indigo-400">
                                    Your knowledge, connected
                                </p>

                                <h1 className="max-w-xl text-3xl font-semibold leading-tight tracking-tight text-white md:text-4xl">
                                    What would you like to
                                    <span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">
                                        {" "}remember?
                                    </span>
                                </h1>

                                <p className="mt-4 max-w-md text-sm leading-7 text-slate-400">
                                    Ask questions about your uploaded PDFs.
                                    Explore concepts, discover information,
                                    and retrieve what you've learned.
                                </p>

                                {/* Suggestions */}
                                <div className="mt-10 grid w-full max-w-2xl gap-3 sm:grid-cols-2">
                                    {suggestions.map((item, index) => (
                                        <button
                                            key={item}
                                            onClick={() => setQuestion(item)}
                                            className={`group rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 text-left transition-all hover:border-indigo-400/30 hover:bg-indigo-500/[0.07] ${index === 2 ? "sm:col-span-2" : ""
                                                }`}
                                        >
                                            <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-400 transition-colors group-hover:bg-indigo-500/20">
                                                <Sparkles size={15} />
                                            </div>

                                            <p className="text-sm text-slate-300 transition-colors group-hover:text-white">
                                                {item}
                                            </p>

                                            <ArrowLeft
                                                size={14}
                                                className="ml-auto mt-3 rotate-180 text-slate-600 transition-all group-hover:translate-x-1 group-hover:text-indigo-400"
                                            />
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Conversation */}
                        {messages.map((message, index) => (
                            <div
                                key={index}
                                className={`mb-8 flex gap-3 md:gap-4 ${message.role === "user"
                                    ? "justify-end"
                                    : "justify-start"
                                    }`}
                            >
                                {message.role === "assistant" && (
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-indigo-400/20 bg-indigo-500/10">
                                        <Bot size={19} className="text-indigo-400" />
                                    </div>
                                )}

                                <div
                                    className={`max-w-[88%] ${message.role === "user"
                                        ? "rounded-2xl rounded-tr-sm border border-indigo-400/20 bg-indigo-600/15 px-4 py-3"
                                        : "min-w-0 flex-1 pt-1"
                                        }`}
                                >
                                    {message.role === "user" ? (
                                        <p className="whitespace-pre-wrap text-sm leading-7 text-indigo-50">
                                            {message.content}
                                        </p>
                                    ) : (
                                        <>
                                            <div className="break-words text-sm leading-7 text-slate-300 [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mb-3 [&_h2]:mt-5 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:mt-4 [&_h3]:font-semibold [&_p]:mb-3 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:mb-1 [&_strong]:font-semibold [&_strong]:text-white [&_code]:rounded [&_code]:bg-white/10 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-indigo-300 [&_pre]:my-4 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-white/10 [&_pre]:bg-[#050810] [&_pre]:p-4">
                                                <ReactMarkdown>
                                                    {message.content}
                                                </ReactMarkdown>
                                            </div>

                                            {message.sources?.length > 0 && (
                                                <div className="mt-6 border-t border-white/[0.08] pt-4">
                                                    <p className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                                                        <FileText size={14} className="text-indigo-400" />
                                                        Retrieved from your knowledge
                                                    </p>

                                                    <div className="flex flex-wrap gap-2">
                                                        {message.sources.map((source) => (
                                                            <div
                                                                key={`${source.documentId}-${source.chunkIndex}`}
                                                                className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2"
                                                            >
                                                                <FileText size={14} className="text-indigo-400" />

                                                                <div>
                                                                    <p className="max-w-[180px] truncate text-xs font-medium text-slate-300">
                                                                        {source.documentTitle}
                                                                    </p>
                                                                    <p className="text-[10px] text-slate-500">
                                                                        Page {source.pageNumber} · Source [{source.sourceNumber}]
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>

                                {message.role === "user" && (
                                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06]">
                                        <User size={18} className="text-slate-300" />
                                    </div>
                                )}
                            </div>
                        ))}

                        {/* Loading */}
                        {loading && (
                            <div className="mb-8 flex items-center gap-3">
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-400/20 bg-indigo-500/10">
                                    <Bot size={19} className="text-indigo-400" />
                                </div>

                                <div className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
                                    <Loader2 size={16} className="animate-spin text-indigo-400" />
                                    <span className="text-sm text-slate-400">
                                        Searching your knowledge...
                                    </span>
                                </div>
                            </div>
                        )}

                        {error && (
                            <p className="mb-5 rounded-xl border border-red-500/20 bg-red-500/[0.06] px-4 py-3 text-sm text-red-400">
                                {error}
                            </p>
                        )}

                        <div ref={bottomRef} />
                    </div>
                </div>

                {/* Bottom Input Area */}
                <div className="shrink-0 px-4 pb-5 pt-3 md:px-8 md:pb-7">
                    <div className="mx-auto max-w-3xl">

                        <form
                            onSubmit={handleSend}
                            className="group relative rounded-2xl border border-white/10 bg-[#111624] p-2 shadow-2xl shadow-black/30 transition-all focus-within:border-indigo-400/40 focus-within:shadow-indigo-950/30"
                        >
                            <textarea
                                value={question}
                                onChange={(e) => setQuestion(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !e.shiftKey) {
                                        e.preventDefault();
                                        handleSend(e);
                                    }
                                }}
                                placeholder="Ask RecallIt anything about your knowledge..."
                                rows={1}
                                className="max-h-36 min-h-[48px] w-full resize-none bg-transparent px-3 py-3 text-sm leading-6 text-white outline-none placeholder:text-slate-500"
                                disabled={loading}
                            />

                            <div className="flex items-center justify-between px-2 pb-1">
                                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                                    <Command size={13} />
                                    <span>Enter to send · Shift + Enter for new line</span>
                                </div>

                                <button
                                    type="submit"
                                    disabled={!question.trim() || loading}
                                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-950/40 transition-all hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-30"
                                >
                                    {loading ? (
                                        <Loader2 size={17} className="animate-spin" />
                                    ) : (
                                        <Send size={17} />
                                    )}
                                </button>
                            </div>
                        </form>

                        <p className="mt-3 text-center text-[11px] text-slate-600">
                            RecallIt AI can make mistakes. Verify important information with its sources.
                        </p>
                    </div>
                </div>
            </main>
        </div>
    );
}

export default Chat;
