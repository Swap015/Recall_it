
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";

import {
    Video,
    ArrowLeft,
    Plus,
    Trash2,
    Loader2,
    RefreshCw,
    ExternalLink,
    MessageSquare,
    FileText,
    X,
    Clock,
    Play,
    Search,
    Layers,
    CheckCircle,
    AlertCircle,
    LayoutGrid,
    List,
    Sparkles,
    Link,
    Database,
    ArrowUpRight,
    Captions,
    Film,
} from "lucide-react";

import api from "../services/api";

// Format transcript timestamps
const formatTimestamp = (seconds) => {
    const total = Math.max(
        0,
        Math.floor(Number(seconds) || 0)
    );

    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;

    return hours > 0
        ? `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
        : `${minutes}:${String(secs).padStart(2, "0")}`;
};

// Extract YouTube video ID
const getVideoId = (value) => {
    try {
        const url = new URL(value.trim());

        if (!["http:", "https:"].includes(url.protocol)) {
            return null;
        }

        const hostname = url.hostname.toLowerCase();

        let id = null;

        if (hostname === "youtu.be") {
            id = url.pathname.split("/")[1];
        } else if (
            [
                "youtube.com",
                "www.youtube.com",
                "m.youtube.com",
                "music.youtube.com",
            ].includes(hostname)
        ) {
            if (url.pathname === "/watch") {
                id = url.searchParams.get("v");
            } else if (
                /^\/(shorts|embed|live)\//.test(url.pathname)
            ) {
                id = url.pathname.split("/")[2];
            }
        }

        return /^[a-zA-Z0-9_-]{11}$/.test(id || "")
            ? id
            : null;

    } catch {
        return null;
    }
};

// Open video at the actual transcript timestamp
const getTimestampUrl = (videoUrl, seconds) => {
    const videoId = getVideoId(videoUrl || "");

    if (!videoId) return null;

    const timestamp = Math.max(
        0,
        Math.floor(Number(seconds) || 0)
    );

    return `https://www.youtube.com/watch?v=${videoId}&t=${timestamp}s`;
};

// Status configuration
const getStatusConfig = (status) => {
    switch (status) {
        case "completed":
            return {
                label: "AI Ready",
                icon: CheckCircle,
                style: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
            };

        case "processing":
            return {
                label: "Processing",
                icon: Loader2,
                style: "bg-amber-500/10 text-amber-400 border-amber-500/20",
            };

        case "pending":
            return {
                label: "Pending",
                icon: Clock,
                style: "bg-amber-500/10 text-amber-400 border-amber-500/20",
            };

        case "failed":
            return {
                label: "Failed",
                icon: AlertCircle,
                style: "bg-red-500/10 text-red-400 border-red-500/20",
            };

        default:
            return {
                label: status || "Unknown",
                icon: Clock,
                style: "bg-slate-800 text-slate-400 border-slate-700",
            };
    }
};

// Format saved date
const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

// Reusable video thumbnail
const VideoThumbnail = ({ video, className = "" }) => {
    const [imageFailed, setImageFailed] = useState(false);

    const id = video.videoId || getVideoId(video.videoUrl || "");

    const thumbnail =
        video.thumbnail ||
        (id
            ? `https://img.youtube.com/vi/${id}/hqdefault.jpg`
            : null);

    useEffect(() => {
        setImageFailed(false);
    }, [thumbnail]);

    return (
        <div
            className={`relative overflow-hidden bg-slate-800 ${className}`}
        >
            {thumbnail && !imageFailed ? (
                <img
                    src={thumbnail}
                    alt={video.title || "YouTube video"}
                    loading="lazy"
                    onError={() => setImageFailed(true)}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
            ) : (
                <div className="flex h-full min-h-28 w-full items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950">
                    <Video
                        size={36}
                        strokeWidth={1.3}
                        className="text-slate-600"
                    />
                </div>
            )}
        </div>
    );
};

const YouTube = () => {
    const navigate = useNavigate();

    const [videoUrl, setVideoUrl] = useState("");
    const [videos, setVideos] = useState([]);

    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [viewingId, setViewingId] = useState(null);

    const [selectedVideo, setSelectedVideo] = useState(null);

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [sortBy, setSortBy] = useState("newest");
    const [view, setView] = useState("grid");

    const [transcriptSearch, setTranscriptSearch] = useState("");

    const previewVideoId = getVideoId(videoUrl);

    // Fetch saved videos
    const fetchVideos = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await api.get("/youtube");

            setVideos(response.data.videos || []);
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Failed to fetch YouTube videos."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchVideos();
    }, []);

    // Add and process video
    const handleAddVideo = async (e) => {
        e.preventDefault();

        if (!videoUrl.trim() || processing) return;

        if (!previewVideoId) {
            setError("Please enter a valid YouTube video URL.");
            return;
        }

        try {
            setProcessing(true);
            setError("");
            setSuccess("");

            const response = await api.post("/youtube", {
                videoUrl: videoUrl.trim(),
            });

            setSuccess(
                response.data.totalChunks != null
                    ? `Video added successfully. ${response.data.totalChunks} transcript chunks created.`
                    : response.data.message || "Video added successfully."
            );

            setVideoUrl("");

            await fetchVideos();

        } catch (error) {
            const message =
                error.response?.data?.message ||
                "Failed to process YouTube video.";

            await fetchVideos();

            setError(message);
        } finally {
            setProcessing(false);
        }
    };

    // View transcript
    const handleView = async (id) => {
        try {
            setViewingId(id);
            setError("");
            setTranscriptSearch("");

            const response = await api.get(`/youtube/${id}`);

            setSelectedVideo(response.data);
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Failed to fetch video details."
            );
        } finally {
            setViewingId(null);
        }
    };

    // Close transcript explorer
    const closeExplorer = () => {
        setSelectedVideo(null);
        setTranscriptSearch("");
    };

    // Close explorer using Escape
    useEffect(() => {
        if (!selectedVideo) return;

        const handleKeyDown = (e) => {
            if (e.key === "Escape") {
                closeExplorer();
            }
        };

        const previousOverflow = document.body.style.overflow;

        document.body.style.overflow = "hidden";

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [selectedVideo]);

    // Delete video
    const handleDelete = async (id) => {
        const confirmed = window.confirm(
            "Delete this video and all its saved transcript data? This action cannot be undone."
        );

        if (!confirmed) return;

        try {
            setDeletingId(id);
            setError("");
            setSuccess("");

            await api.delete(`/youtube/${id}`);

            setVideos((prev) =>
                prev.filter((video) => video._id !== id)
            );

            if (selectedVideo?.video?._id === id) {
                closeExplorer();
            }

            setSuccess("Video deleted successfully.");
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Failed to delete video."
            );
        } finally {
            setDeletingId(null);
        }
    };

    // Open video-specific RAG chat
    const handleAskAI = (video) => {
        navigate(
            `/chat?videoRecordId=${encodeURIComponent(video._id)}`
        );
    };

    // Library statistics
    const completedCount = videos.filter(
        (video) => video.status === "completed"
    ).length;

    const processingCount = videos.filter(
        (video) =>
            video.status === "processing" ||
            video.status === "pending"
    ).length;

    const failedCount = videos.filter(
        (video) => video.status === "failed"
    ).length;

    const stats = [
        {
            label: "Saved videos",
            value: videos.length,
            icon: Film,
            style: "bg-indigo-500/10 text-indigo-400",
        },
        {
            label: "AI ready",
            value: completedCount,
            icon: Sparkles,
            style: "bg-emerald-500/10 text-emerald-400",
        },
        {
            label: "Processing",
            value: processingCount,
            icon: Clock,
            style: "bg-amber-500/10 text-amber-400",
        },
        {
            label: "Failed imports",
            value: failedCount,
            icon: AlertCircle,
            style: "bg-red-500/10 text-red-400",
        },
    ];

    // Search, filter and sort
    const filteredVideos = videos
        .filter((video) => {
            const query = search.trim().toLowerCase();

            const matchesSearch =
                (video.title || "").toLowerCase().includes(query) ||
                (video.channelName || "").toLowerCase().includes(query);

            const matchesStatus =
                statusFilter === "all" ||
                video.status === statusFilter;

            return matchesSearch && matchesStatus;
        })
        .sort((a, b) => {
            if (sortBy === "title") {
                return (a.title || "").localeCompare(b.title || "");
            }

            const dateA = new Date(a.createdAt || 0).getTime();
            const dateB = new Date(b.createdAt || 0).getTime();

            return sortBy === "oldest"
                ? dateA - dateB
                : dateB - dateA;
        });

    const hasFilters =
        search.trim() !== "" ||
        statusFilter !== "all" ||
        sortBy !== "newest";

    const resetFilters = () => {
        setSearch("");
        setStatusFilter("all");
        setSortBy("newest");
    };

    // Search extracted transcript chunks
    const filteredChunks = (selectedVideo?.chunks || []).filter(
        (chunk) => {
            const query = transcriptSearch.trim().toLowerCase();

            return (
                (chunk.text || "").toLowerCase().includes(query) ||
                formatTimestamp(chunk.startTime).includes(query)
            );
        }
    );

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100">

            {/* Navigation */}
            <header className="border-b border-slate-800/80">

                <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">

                    <div className="flex items-center gap-3">

                        <button
                            onClick={() => navigate("/dashboard")}
                            aria-label="Back to dashboard"
                            className="rounded-lg border border-slate-800 p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                        >
                            <ArrowLeft size={17} />
                        </button>

                        <div className="flex items-center gap-2 text-sm">

                            <button
                                onClick={() => navigate("/dashboard")}
                                className="text-slate-500 hover:text-slate-200"
                            >
                                Dashboard
                            </button>

                            <span className="text-slate-700">/</span>

                            <span className="font-medium text-slate-200">
                                YouTube Library
                            </span>

                        </div>
                    </div>

                    <div className="hidden items-center gap-2 text-xs text-slate-500 sm:flex">
                        <span className="h-2 w-2 rounded-full bg-indigo-400" />
                        Personal workspace
                    </div>

                </div>
            </header>

            <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 md:py-10">

                {/* Hero */}
                <section className="relative mb-7 overflow-hidden py-4">

                    <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full blur-3xl" />

                    <div className="relative flex items-center justify-between gap-5">

                        <div>

                            <div className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-indigo-400">
                                <Layers size={14} />
                                Knowledge library
                            </div>

                            <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
                                YouTube Library
                            </h1>

                            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-400 md:text-base">
                                Watch less. Understand more. Turn videos
                                into searchable knowledge, explore
                                transcripts and have conversations
                                with your content.
                            </p>

                            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">

                                <span className="flex items-center gap-1.5 text-xs text-slate-400">
                                    <Captions size={14} className="text-indigo-400" />
                                    Transcript extraction
                                </span>

                                <span className="flex items-center gap-1.5 text-xs text-slate-400">
                                    <Clock size={14} className="text-indigo-400" />
                                    Timestamp navigation
                                </span>

                                <span className="flex items-center gap-1.5 text-xs text-slate-400">
                                    <Sparkles size={14} className="text-indigo-400" />
                                    AI conversations
                                </span>

                            </div>

                        </div>

                        <div className="hidden h-24 w-24 shrink-0 items-center justify-center rounded-3xl border border-red-500/20 bg-red-500/10 md:flex">

                            <div className="flex h-12 w-16 items-center justify-center rounded-xl bg-red-500 text-white">
                                <Play size={25} fill="currentColor" />
                            </div>

                        </div>

                    </div>

                </section>

                {/* Statistics */}
                <section className="mb-8 grid grid-cols-2 gap-3 xl:grid-cols-4">

                    {stats.map((stat) => {
                        const Icon = stat.icon;

                        return (
                            <div
                                key={stat.label}
                                className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5"
                            >
                                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${stat.style}`}>
                                    <Icon size={19} />
                                </div>

                                <div>
                                    <p className="mb-1 text-xs text-slate-400">
                                        {stat.label}
                                    </p>

                                    <p className="text-2xl font-semibold tracking-tight tabular-nums">
                                        {loading ? "—" : stat.value}
                                    </p>
                                </div>
                            </div>
                        );
                    })}

                </section>

                {/* Error Message */}
                {error && (
                    <div
                        role="alert"
                        className="mb-5 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-400"
                    >
                        <AlertCircle size={18} className="shrink-0" />

                        <p className="flex-1">{error}</p>

                        <button
                            onClick={() => setError("")}
                            aria-label="Dismiss error"
                        >
                            <X size={17} />
                        </button>
                    </div>
                )}

                {/* Success Message */}
                {success && (
                    <div
                        role="status"
                        className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-400"
                    >
                        <CheckCircle size={18} className="shrink-0" />

                        <p className="flex-1">{success}</p>

                        <button
                            onClick={() => setSuccess("")}
                            aria-label="Dismiss success message"
                        >
                            <X size={17} />
                        </button>
                    </div>
                )}

                {/* Video Import Workspace */}
                <section className="mb-10 grid gap-4 lg:grid-cols-3">

                    {/* Import Panel */}
                    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6 lg:col-span-2">

                        <div className="mb-6 flex items-center gap-3">

                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400">
                                <Link size={21} />
                            </div>

                            <div>
                                <h2 className="font-semibold">
                                    Import a video
                                </h2>

                                <p className="mt-1 text-xs text-slate-500">
                                    Turn any supported YouTube video into knowledge.
                                </p>
                            </div>

                        </div>

                        <form onSubmit={handleAddVideo}>

                            <label
                                htmlFor="youtube-url"
                                className="mb-2 block text-xs font-medium text-slate-400"
                            >
                                YouTube video URL
                            </label>

                            <div className="relative">

                                <div className="absolute left-4 top-1/2 -translate-y-1/2">

                                    <div className="flex h-5 w-7 items-center justify-center rounded-md bg-red-500 text-white">
                                        <Play size={11} fill="currentColor" />
                                    </div>

                                </div>

                                <input
                                    id="youtube-url"
                                    type="url"
                                    value={videoUrl}
                                    onChange={(e) => {
                                        setVideoUrl(e.target.value);
                                        setError("");
                                    }}
                                    disabled={processing}
                                    placeholder="https://www.youtube.com/watch?v=..."
                                    required
                                    className={`h-13 w-full rounded-xl border bg-slate-950 py-4 pl-14 pr-12 text-sm outline-none transition placeholder:text-slate-600 ${videoUrl.trim() && !previewVideoId
                                        ? "border-red-500/40 focus:border-red-500"
                                        : "border-slate-700 focus:border-indigo-500"
                                        }`}
                                />

                                {videoUrl && !processing && (
                                    <button
                                        type="button"
                                        onClick={() => setVideoUrl("")}
                                        aria-label="Clear video URL"
                                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                                    >
                                        <X size={17} />
                                    </button>
                                )}

                            </div>

                            {/* URL Validation */}
                            {videoUrl.trim() && !previewVideoId && (
                                <p className="mt-2 flex items-center gap-1.5 text-xs text-red-400">
                                    <AlertCircle size={13} />
                                    Enter a valid YouTube video link.
                                </p>
                            )}

                            {/* Video Preview */}
                            {previewVideoId ? (
                                <div className="mt-5 flex flex-col gap-4 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-3 sm:flex-row sm:items-center">

                                    <VideoThumbnail
                                        video={{
                                            videoId: previewVideoId,
                                            title: "Video preview",
                                        }}
                                        className="aspect-video w-full shrink-0 rounded-lg sm:w-40"
                                    />

                                    <div className="min-w-0 flex-1">

                                        <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                                            <CheckCircle size={14} />
                                            Valid video link
                                        </div>

                                        <p className="text-sm font-medium text-slate-200">
                                            Ready to import
                                        </p>

                                        <p className="mt-1 text-xs text-slate-500">
                                            Video details and transcript will
                                            be retrieved during processing.
                                        </p>

                                        <a
                                            href={`https://www.youtube.com/watch?v=${previewVideoId}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="mt-3 inline-flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300"
                                        >
                                            Preview on YouTube
                                            <ArrowUpRight size={13} />
                                        </a>

                                    </div>
                                </div>
                            ) : (
                                <div className="mt-5 flex items-center gap-3 rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-4">

                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-800/60 text-slate-500">
                                        <Video size={20} />
                                    </div>

                                    <div>
                                        <p className="text-xs font-medium text-slate-400">
                                            Video preview
                                        </p>

                                        <p className="mt-1 text-xs text-slate-600">
                                            Paste a YouTube link to preview your video.
                                        </p>
                                    </div>

                                </div>
                            )}

                            {/* Processing State */}
                            {processing && (
                                <div
                                    role="status"
                                    className="mt-5 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4"
                                >

                                    <div className="flex items-center gap-3">

                                        <Loader2
                                            size={19}
                                            className="shrink-0 animate-spin text-indigo-400"
                                        />

                                        <p className="text-sm font-medium text-indigo-300">
                                            Building your video knowledge...
                                        </p>

                                    </div>

                                    <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-slate-800">
                                        <div className="h-full w-2/3 animate-pulse rounded-full bg-indigo-500" />
                                    </div>

                                    <p className="mt-3 text-xs leading-relaxed text-slate-500">
                                        Extracting available transcript content
                                        and generating searchable knowledge.
                                        Longer videos may take several minutes.
                                    </p>

                                </div>
                            )}

                            {/* Import Footer */}
                            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">

                                <span className="flex items-center gap-2 text-xs text-slate-500">
                                    <Captions size={15} />
                                    Requires an available transcript
                                </span>

                                <button
                                    type="submit"
                                    disabled={processing || !previewVideoId}
                                    className="flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    {processing ? (
                                        <Loader2
                                            size={17}
                                            className="animate-spin"
                                        />
                                    ) : (
                                        <Plus size={18} />
                                    )}

                                    {processing
                                        ? "Processing video..."
                                        : "Import video"}
                                </button>

                            </div>

                        </form>

                    </div>

                    {/* Knowledge Pipeline */}
                    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">

                        <div className="mb-6">

                            <h3 className="text-sm font-semibold">
                                From video to knowledge
                            </h3>

                            <p className="mt-1 text-xs text-slate-500">
                                How Recall_it processes your videos.
                            </p>

                        </div>

                        <div className="space-y-5">

                            {[
                                {
                                    icon: Link,
                                    title: "Import video",
                                    description: "Add a YouTube video link.",
                                },
                                {
                                    icon: Captions,
                                    title: "Extract transcript",
                                    description: "Retrieve text and real timestamps.",
                                },
                                {
                                    icon: Database,
                                    title: "Index knowledge",
                                    description: "Generate searchable embeddings.",
                                },
                                {
                                    icon: Sparkles,
                                    title: "Ask anything",
                                    description: "Chat with your video content.",
                                },
                            ].map((step, index) => {
                                const Icon = step.icon;

                                return (
                                    <div
                                        key={step.title}
                                        className="relative flex gap-3"
                                    >

                                        {index !== 3 && (
                                            <div className="absolute left-[17px] top-9 h-5 w-px bg-slate-700" />
                                        )}

                                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700/70 bg-slate-950 text-indigo-400">
                                            <Icon size={16} />
                                        </div>

                                        <div>
                                            <p className="text-xs font-medium text-slate-200">
                                                {step.title}
                                            </p>

                                            <p className="mt-1 text-xs leading-relaxed text-slate-500">
                                                {step.description}
                                            </p>
                                        </div>

                                    </div>
                                );
                            })}

                        </div>

                    </div>

                </section>

                {/* Library */}
                <section>

                    {/* Library Heading */}
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-4">

                        <div>
                            <h2 className="text-lg font-semibold">
                                Your video collection
                            </h2>

                            <p className="mt-1 text-sm text-slate-500">
                                Revisit, explore and learn from your saved videos.
                            </p>
                        </div>

                        <div className="flex items-center gap-2">

                            <button
                                onClick={fetchVideos}
                                disabled={
                                    loading ||
                                    processing ||
                                    deletingId !== null
                                }
                                title="Refresh videos"
                                aria-label="Refresh videos"
                                className="rounded-lg border border-slate-800 bg-slate-900 p-2.5 text-slate-400 transition hover:text-white disabled:opacity-50"
                            >
                                <RefreshCw
                                    size={17}
                                    className={loading ? "animate-spin" : ""}
                                />
                            </button>

                            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">

                                <button
                                    onClick={() => setView("grid")}
                                    aria-label="Grid view"
                                    aria-pressed={view === "grid"}
                                    className={`rounded-md p-2 transition ${view === "grid"
                                        ? "bg-slate-700 text-white"
                                        : "text-slate-500 hover:text-white"
                                        }`}
                                >
                                    <LayoutGrid size={17} />
                                </button>

                                <button
                                    onClick={() => setView("list")}
                                    aria-label="List view"
                                    aria-pressed={view === "list"}
                                    className={`rounded-md p-2 transition ${view === "list"
                                        ? "bg-slate-700 text-white"
                                        : "text-slate-500 hover:text-white"
                                        }`}
                                >
                                    <List size={18} />
                                </button>

                            </div>

                        </div>

                    </div>

                    {/* Search Toolbar */}
                    <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-3 lg:flex-row">

                        <div className="relative flex-1">

                            <Search
                                size={18}
                                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                            />

                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search by video title or channel..."
                                aria-label="Search videos"
                                className="h-11 w-full rounded-lg border border-slate-800 bg-slate-950 pl-11 pr-10 text-sm outline-none transition placeholder:text-slate-600 focus:border-indigo-500"
                            />

                            {search && (
                                <button
                                    onClick={() => setSearch("")}
                                    aria-label="Clear search"
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                                >
                                    <X size={16} />
                                </button>
                            )}

                        </div>

                        <div className="flex flex-wrap gap-2">

                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                aria-label="Filter videos by status"
                                className="h-11 flex-1 cursor-pointer rounded-lg border border-slate-800 bg-slate-950 px-4 text-sm text-slate-300 outline-none focus:border-indigo-500 sm:w-40"
                            >
                                <option value="all">All statuses</option>
                                <option value="completed">AI Ready</option>
                                <option value="processing">Processing</option>
                                <option value="pending">Pending</option>
                                <option value="failed">Failed</option>
                            </select>

                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value)}
                                aria-label="Sort videos"
                                className="h-11 flex-1 cursor-pointer rounded-lg border border-slate-800 bg-slate-950 px-4 text-sm text-slate-300 outline-none focus:border-indigo-500 sm:w-40"
                            >
                                <option value="newest">Newest first</option>
                                <option value="oldest">Oldest first</option>
                                <option value="title">Title A–Z</option>
                            </select>

                        </div>

                    </div>

                    {/* Result Count */}
                    <div className="flex items-center justify-between py-5">

                        <p className="text-xs text-slate-500">
                            {loading
                                ? "Loading your videos..."
                                : `Showing ${filteredVideos.length} of ${videos.length} videos`}
                        </p>

                        {hasFilters && (
                            <button
                                onClick={resetFilters}
                                className="flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300"
                            >
                                <X size={13} />
                                Clear filters
                            </button>
                        )}

                    </div>

                    {/* Loading Skeletons */}
                    {loading && (
                        <div className={`grid gap-4 ${view === "grid"
                            ? "md:grid-cols-2 xl:grid-cols-3"
                            : "grid-cols-1"
                            }`}>

                            {Array.from({ length: 6 }).map((_, index) => (
                                <div
                                    key={index}
                                    className="animate-pulse overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60"
                                >
                                    <div className="aspect-video bg-slate-800" />

                                    <div className="space-y-4 p-5">
                                        <div className="h-3 w-24 rounded bg-slate-800" />
                                        <div className="h-4 w-full rounded bg-slate-800" />
                                        <div className="h-4 w-2/3 rounded bg-slate-800" />
                                        <div className="h-10 rounded-lg bg-slate-800" />
                                        <div className="h-9 rounded-lg bg-slate-800" />
                                    </div>
                                </div>
                            ))}

                        </div>
                    )}

                    {/* Empty State */}
                    {!loading && !error && filteredVideos.length === 0 && (
                        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 px-6 py-20 text-center">

                            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 text-slate-500">

                                {hasFilters ? (
                                    <Search size={27} />
                                ) : (
                                    <Video size={27} />
                                )}

                            </div>

                            <h3 className="text-lg font-semibold">
                                {videos.length === 0
                                    ? "Your video library starts here"
                                    : "No matching videos"}
                            </h3>

                            <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500">
                                {videos.length === 0
                                    ? "Import a tutorial, lecture or educational video and make its transcript available to your AI assistant."
                                    : "Try another search term or change your library filters."}
                            </p>

                            <button
                                onClick={() => {
                                    if (videos.length === 0) {
                                        const input = document.getElementById("youtube-url");

                                        input?.scrollIntoView({
                                            behavior: "smooth",
                                            block: "center",
                                        });

                                        input?.focus();
                                    } else {
                                        resetFilters();
                                    }
                                }}
                                disabled={processing}
                                className="mt-6 flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium transition hover:bg-indigo-500 disabled:opacity-50"
                            >
                                {videos.length === 0 ? (
                                    <>
                                        <Plus size={16} />
                                        Import first video
                                    </>
                                ) : (
                                    "Reset filters"
                                )}
                            </button>

                        </div>
                    )}

                    {/* Video Cards */}
                    {!loading && filteredVideos.length > 0 && (
                        <div className={`grid gap-4 ${view === "grid"
                            ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
                            : "grid-cols-1"
                            }`}>

                            {filteredVideos.map((video) => {
                                const status = getStatusConfig(video.status);
                                const StatusIcon = status.icon;

                                const isReady = video.status === "completed";
                                const isDeleting = deletingId === video._id;
                                const isViewing = viewingId === video._id;

                                const watchUrl = getTimestampUrl(
                                    video.videoUrl,
                                    0
                                );

                                return (
                                    <article
                                        key={video._id}
                                        className={`group flex min-w-0 overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70 transition-all duration-200 hover:border-slate-600 hover:bg-slate-900 ${view === "list"
                                            ? "flex-col sm:flex-row"
                                            : "flex-col"
                                            } ${isDeleting ? "opacity-50" : ""
                                            }`}
                                    >

                                        {/* Thumbnail */}
                                        <div className={`relative shrink-0 overflow-hidden ${view === "list"
                                            ? "aspect-video sm:w-64 lg:w-80"
                                            : "aspect-video w-full"
                                            }`}>

                                            <VideoThumbnail
                                                video={video}
                                                className="absolute inset-0 h-full w-full"
                                            />

                                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/10" />

                                            {/* Source Label */}
                                            <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-md bg-black/70 px-2 py-1 text-[10px] font-medium text-white backdrop-blur-sm">

                                                <div className="flex h-3.5 w-5 items-center justify-center rounded bg-red-500">
                                                    <Play
                                                        size={8}
                                                        fill="currentColor"
                                                    />
                                                </div>

                                                YouTube

                                            </div>

                                            {/* Play Button */}
                                            {watchUrl && (
                                                <a
                                                    href={watchUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    aria-label={`Watch ${video.title || "video"} on YouTube`}
                                                    className="absolute inset-0 flex items-center justify-center"
                                                >
                                                    <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-black/50 text-white backdrop-blur-md transition group-hover:scale-110 group-hover:bg-red-600">

                                                        <Play
                                                            size={20}
                                                            fill="currentColor"
                                                            className="ml-0.5"
                                                        />

                                                    </div>
                                                </a>
                                            )}

                                        </div>

                                        {/* Video Details */}
                                        <div className="flex min-w-0 flex-1 flex-col p-5">

                                            <div className="mb-3 flex items-center justify-between gap-2">

                                                <span
                                                    title={video.channelName}
                                                    className="truncate text-xs text-slate-500"
                                                >
                                                    {video.channelName || "YouTube"}
                                                </span>

                                                <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium ${status.style}`}>

                                                    <StatusIcon
                                                        size={12}
                                                        className={
                                                            video.status === "processing"
                                                                ? "animate-spin"
                                                                : ""
                                                        }
                                                    />

                                                    {status.label}

                                                </span>

                                            </div>

                                            <h3
                                                title={video.title}
                                                className="line-clamp-2 text-sm font-semibold leading-6 text-slate-100"
                                            >
                                                {video.title || "Untitled video"}
                                            </h3>

                                            <div className="mb-5 mt-3 flex items-center gap-1.5 text-xs text-slate-500">
                                                <Clock size={13} />
                                                Added {formatDate(video.createdAt)}
                                            </div>

                                            {/* Status Information */}
                                            {video.status === "failed" && (
                                                <div className="mb-4 rounded-lg border border-red-500/15 bg-red-500/5 p-3 text-xs leading-relaxed text-red-400">
                                                    Video processing failed.
                                                    Check transcript availability
                                                    before importing again.
                                                </div>
                                            )}

                                            {(video.status === "processing" ||
                                                video.status === "pending") && (
                                                    <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-500/15 bg-amber-500/5 p-3 text-xs text-amber-400">

                                                        <Clock size={14} />

                                                        Waiting for video processing

                                                    </div>
                                                )}

                                            {/* Primary AI Action */}
                                            <button
                                                onClick={() => handleAskAI(video)}
                                                disabled={!isReady || isDeleting}
                                                className="mt-auto flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
                                            >
                                                <Sparkles size={16} />
                                                Ask AI about this video
                                                <ArrowUpRight size={14} />
                                            </button>

                                            {/* Secondary Actions */}
                                            <div className="mt-3 flex items-center gap-2">

                                                <button
                                                    onClick={() => handleView(video._id)}
                                                    disabled={
                                                        viewingId !== null ||
                                                        deletingId !== null ||
                                                        !isReady
                                                    }
                                                    className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-700/80 px-3 py-2.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 disabled:opacity-40"
                                                >
                                                    {isViewing ? (
                                                        <Loader2
                                                            size={15}
                                                            className="animate-spin"
                                                        />
                                                    ) : (
                                                        <Captions size={16} />
                                                    )}

                                                    {isViewing
                                                        ? "Opening..."
                                                        : "Transcript"}
                                                </button>

                                                {watchUrl && (
                                                    <a
                                                        href={watchUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        title="Open YouTube"
                                                        aria-label="Open original video"
                                                        className="rounded-lg border border-slate-800 p-2.5 text-slate-500 transition hover:bg-slate-800 hover:text-white"
                                                    >
                                                        <ExternalLink size={16} />
                                                    </a>
                                                )}

                                                <button
                                                    onClick={() => handleDelete(video._id)}
                                                    disabled={
                                                        deletingId !== null ||
                                                        viewingId !== null ||
                                                        video.status === "processing" ||
                                                        video.status === "pending"
                                                    }
                                                    title="Delete video"
                                                    aria-label="Delete video"
                                                    className="rounded-lg border border-slate-800 p-2.5 text-slate-500 transition hover:border-red-500/20 hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"
                                                >
                                                    {isDeleting ? (
                                                        <Loader2
                                                            size={16}
                                                            className="animate-spin"
                                                        />
                                                    ) : (
                                                        <Trash2 size={16} />
                                                    )}
                                                </button>

                                            </div>

                                        </div>

                                    </article>
                                );
                            })}

                        </div>
                    )}

                </section>

                {/* Footer */}
                {!loading && videos.length > 0 && (
                    <footer className="flex items-center justify-center gap-2 py-10 text-xs text-slate-600">
                        <Layers size={14} />
                        Recall_it — Your second brain.
                    </footer>
                )}

            </main>

            {/* Transcript Explorer */}
            {selectedVideo && (
                <div className="fixed inset-0 z-50">

                    {/* Overlay */}
                    <div
                        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                        onClick={closeExplorer}
                    />

                    {/* Right-side Drawer */}
                    <aside
                        role="dialog"
                        aria-modal="true"
                        aria-label="Video transcript explorer"
                        className="absolute inset-y-0 right-0 flex w-full max-w-3xl flex-col border-l border-slate-800 bg-slate-950 shadow-2xl"
                    >

                        {/* Explorer Header */}
                        <header className="shrink-0 border-b border-slate-800 bg-slate-900/60 p-5 sm:p-6">

                            <div className="mb-5 flex items-center justify-between">

                                <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-indigo-400">
                                    <Captions size={16} />
                                    Transcript explorer
                                </div>

                                <button
                                    autoFocus
                                    onClick={closeExplorer}
                                    aria-label="Close transcript explorer"
                                    className="rounded-lg border border-slate-800 p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                                >
                                    <X size={19} />
                                </button>

                            </div>

                            {/* Video Information */}
                            <div className="flex items-start gap-4">

                                <VideoThumbnail
                                    video={selectedVideo.video}
                                    className="aspect-video w-28 shrink-0 rounded-lg sm:w-44"
                                />

                                <div className="min-w-0 flex-1">

                                    <p className="mb-1 text-xs text-slate-500">
                                        {selectedVideo.video.channelName || "YouTube"}
                                    </p>

                                    <h2 className="line-clamp-3 text-sm font-semibold leading-6 sm:text-base">
                                        {selectedVideo.video.title || "Untitled video"}
                                    </h2>

                                    {getTimestampUrl(
                                        selectedVideo.video.videoUrl,
                                        0
                                    ) && (
                                            <a
                                                href={getTimestampUrl(
                                                    selectedVideo.video.videoUrl,
                                                    0
                                                )}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="mt-2 inline-flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300"
                                            >
                                                Watch original video
                                                <ExternalLink size={12} />
                                            </a>
                                        )}

                                </div>

                            </div>

                            {/* Explorer Statistics */}
                            <div className="mt-5 grid grid-cols-2 gap-3">

                                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">

                                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                                        <Layers size={13} />
                                        Transcript chunks
                                    </p>

                                    <p className="mt-1 text-xl font-semibold tabular-nums">
                                        {selectedVideo.totalChunks ??
                                            selectedVideo.chunks?.length ??
                                            0}
                                    </p>

                                </div>

                                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">

                                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                                        <Sparkles size={13} />
                                        Knowledge status
                                    </p>

                                    <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-emerald-400">
                                        <CheckCircle size={15} />
                                        AI Ready
                                    </p>

                                </div>

                            </div>

                        </header>

                        {/* Transcript Search */}
                        <div className="shrink-0 border-b border-slate-800 p-5">

                            <div className="relative">

                                <Search
                                    size={17}
                                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                                />

                                <input
                                    type="text"
                                    value={transcriptSearch}
                                    onChange={(e) =>
                                        setTranscriptSearch(e.target.value)
                                    }
                                    placeholder="Search transcript or timestamp..."
                                    aria-label="Search transcript"
                                    className="h-11 w-full rounded-lg border border-slate-800 bg-slate-900 pl-11 pr-10 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500"
                                />

                                {transcriptSearch && (
                                    <button
                                        onClick={() => setTranscriptSearch("")}
                                        aria-label="Clear transcript search"
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                                    >
                                        <X size={16} />
                                    </button>
                                )}

                            </div>

                            <div className="mt-4 flex items-center justify-between gap-2">

                                <p className="flex items-center gap-2 text-xs text-slate-400">
                                    <FileText size={14} />
                                    Extracted transcript
                                </p>

                                <p className="text-xs text-slate-500">
                                    {filteredChunks.length} chunks
                                </p>

                            </div>

                        </div>

                        {/* Transcript Timeline */}
                        <div className="flex-1 overflow-y-auto p-5 sm:p-6">

                            {filteredChunks.length === 0 ? (
                                <div className="flex flex-col items-center py-16 text-center">

                                    <Captions
                                        size={32}
                                        className="mb-4 text-slate-600"
                                    />

                                    <h3 className="text-sm font-medium">
                                        {transcriptSearch
                                            ? "No matching transcript content"
                                            : "No transcript available"}
                                    </h3>

                                    <p className="mt-2 text-xs text-slate-500">
                                        {transcriptSearch
                                            ? "Try another keyword or timestamp."
                                            : "There are no extracted transcript chunks."}
                                    </p>

                                </div>
                            ) : (
                                <div className="space-y-5">

                                    {filteredChunks.map((chunk, index) => {
                                        const timestampUrl = getTimestampUrl(
                                            selectedVideo.video.videoUrl,
                                            chunk.startTime
                                        );

                                        return (
                                            <div
                                                key={`${chunk.chunkIndex}-${index}`}
                                                className="relative flex gap-3 sm:gap-4"
                                            >

                                                {/* Timeline */}
                                                <div className="relative hidden w-7 shrink-0 sm:block">

                                                    {index !== filteredChunks.length - 1 && (
                                                        <div className="absolute bottom-[-20px] left-1/2 top-7 w-px bg-slate-800" />
                                                    )}

                                                    <div className="relative z-10 flex h-7 w-7 items-center justify-center rounded-full border border-indigo-500/20 bg-slate-900 text-indigo-400">

                                                        <Play
                                                            size={11}
                                                            fill="currentColor"
                                                        />

                                                    </div>

                                                </div>

                                                {/* Chunk Card */}
                                                <article className="min-w-0 flex-1 overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60">

                                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-3">

                                                        <span className="text-xs font-medium text-slate-400">
                                                            Chunk {chunk.chunkIndex + 1}
                                                        </span>

                                                        {timestampUrl ? (
                                                            <a
                                                                href={timestampUrl}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                title="Watch this part of the video"
                                                                className="inline-flex items-center gap-1.5 rounded-md border border-indigo-500/15 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-medium tabular-nums text-indigo-400 transition hover:bg-indigo-500/20"
                                                            >
                                                                <Play
                                                                    size={11}
                                                                    fill="currentColor"
                                                                />

                                                                {formatTimestamp(chunk.startTime)}

                                                                {" – "}

                                                                {formatTimestamp(chunk.endTime)}

                                                                <ExternalLink size={11} />
                                                            </a>
                                                        ) : (
                                                            <span className="text-xs text-slate-500">
                                                                {formatTimestamp(chunk.startTime)}
                                                            </span>
                                                        )}

                                                    </div>

                                                    <div className="p-4 sm:p-5">

                                                        <p className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-300">
                                                            {chunk.text}
                                                        </p>

                                                    </div>

                                                    {/* Individual Video Link */}
                                                    {timestampUrl && (
                                                        <div className="border-t border-slate-800/70 px-4 py-3">

                                                            <a
                                                                href={timestampUrl}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="inline-flex items-center gap-1.5 text-xs text-slate-500 transition hover:text-indigo-400"
                                                            >
                                                                <ExternalLink size={12} />

                                                                Watch from {formatTimestamp(chunk.startTime)}

                                                            </a>

                                                        </div>
                                                    )}

                                                </article>

                                            </div>
                                        );
                                    })}

                                </div>
                            )}

                        </div>

                        {/* Explorer Footer */}
                        <footer className="shrink-0 border-t border-slate-800 bg-slate-900/80 p-4 sm:p-5">

                            <div className="mb-3 flex items-center gap-2 text-xs text-slate-500">
                                <Database size={14} />
                                Chat using this video's extracted knowledge.
                            </div>

                            <div className="flex gap-3">

                                <button
                                    onClick={closeExplorer}
                                    className="rounded-lg border border-slate-700 px-4 py-3 text-xs font-medium text-slate-300 transition hover:bg-slate-800"
                                >
                                    Close
                                </button>

                                <button
                                    onClick={() =>
                                        handleAskAI(selectedVideo.video)
                                    }
                                    disabled={selectedVideo.video.status !== "completed"}
                                    className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-3 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-40"
                                >
                                    <Sparkles size={17} />
                                    Ask AI about this video
                                    <ArrowUpRight size={15} />
                                </button>

                            </div>

                        </footer>

                    </aside>

                </div>
            )}

        </div>
    );
};

export default YouTube;
