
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
} from "lucide-react";

import api from "../services/api";

const formatTimestamp = (seconds) => {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));

    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;

    return hours > 0
        ? `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
        : `${minutes}:${String(secs).padStart(2, "0")}`;
};

const getTimestampUrl = (videoUrl, seconds) => {
    const url = new URL(videoUrl);
    url.searchParams.set("t", `${Math.floor(seconds)}s`);
    return url.toString();
};

const statusStyles = {
    completed: "bg-green-500/10 text-green-400",
    processing: "bg-yellow-500/10 text-yellow-400",
    pending: "bg-yellow-500/10 text-yellow-400",
    failed: "bg-red-500/10 text-red-400",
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

    // 1. Fetch all saved videos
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

    // 2. Add and process a YouTube video
    const handleAddVideo = async (e) => {
        e.preventDefault();

        if (!videoUrl.trim() || processing) return;

        try {
            setProcessing(true);
            setError("");
            setSuccess("");

            const response = await api.post("/youtube", {
                videoUrl: videoUrl.trim(),
            });

            setSuccess(
                `Video added successfully! ${response.data.totalChunks} transcript chunks created.`
            );

            setVideoUrl("");

            await fetchVideos();
        } catch (error) {
            const message =
                error.response?.data?.message ||
                "Failed to process YouTube video.";

            // Refresh to display failed video records
            await fetchVideos();

            setError(message);
        } finally {
            setProcessing(false);
        }
    };

    // 3. View video transcript
    const handleView = async (id) => {
        try {
            setViewingId(id);
            setError("");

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

    // 4. Delete video
    const handleDelete = async (id) => {
        const confirmed = window.confirm(
            "Delete this video and all its saved transcript data?"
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
                setSelectedVideo(null);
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

    // 5. Open video-specific AI chat
    const handleAskAI = (video) => {
        navigate(
            `/chat?videoRecordId=${encodeURIComponent(video._id)}`
        );
    };

    return (
        <div className="min-h-screen bg-slate-950 p-5 text-white md:p-10">

            <div className="mx-auto max-w-7xl">

                {/* Back navigation */}
                <button
                    onClick={() => navigate("/dashboard")}
                    className="mb-8 flex items-center gap-2 text-sm text-slate-400 transition hover:text-white"
                >
                    <ArrowLeft size={18} />
                    Back to Dashboard
                </button>

                {/* Header */}
                <div className="mb-8 flex flex-wrap items-center justify-between gap-4">

                    <div className="flex items-center gap-4">
                        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-red-500/20 bg-red-500/10">
                            <Video
                                size={30}
                                className="text-red-400"
                            />
                        </div>

                        <div>
                            <h1 className="text-2xl font-semibold md:text-3xl">
                                YouTube Library
                            </h1>

                            <p className="mt-1 text-sm text-slate-400">
                                Turn videos into searchable knowledge.
                            </p>
                        </div>
                    </div>

                    <button
                        onClick={fetchVideos}
                        disabled={loading || processing || deletingId !== null}
                        className="flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2 text-sm transition hover:bg-slate-800 disabled:opacity-50"
                    >
                        <RefreshCw
                            size={16}
                            className={loading ? "animate-spin" : ""}
                        />
                        Refresh
                    </button>
                </div>

                {/* Error message */}
                {error && (
                    <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
                        {error}

                        <button onClick={() => setError("")}>
                            <X size={18} />
                        </button>
                    </div>
                )}

                {/* Success message */}
                {success && (
                    <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-400">
                        {success}

                        <button onClick={() => setSuccess("")}>
                            <X size={18} />
                        </button>
                    </div>
                )}

                {/* Add video section */}
                <div className="mb-10 rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 to-slate-950 p-6 md:p-8">

                    <div className="mb-5 flex items-center gap-3">
                        <div className="rounded-xl bg-indigo-500/10 p-3">
                            <Plus
                                size={23}
                                className="text-indigo-400"
                            />
                        </div>

                        <div>
                            <h2 className="font-semibold">
                                Add a YouTube Video
                            </h2>

                            <p className="mt-1 text-sm text-slate-400">
                                Extract transcripts and add them to your personal knowledge base.
                            </p>
                        </div>
                    </div>

                    <form
                        onSubmit={handleAddVideo}
                        className="flex flex-col gap-3 md:flex-row"
                    >
                        <div className="flex flex-1 items-center gap-3 rounded-xl border border-slate-700 bg-slate-950 px-4">

                            <Video
                                size={21}
                                className="shrink-0 text-red-400"
                            />

                            <input
                                type="url"
                                value={videoUrl}
                                onChange={(e) =>
                                    setVideoUrl(e.target.value)
                                }
                                placeholder="Paste a YouTube video URL..."
                                disabled={processing}
                                required
                                className="w-full bg-transparent py-4 text-sm text-white outline-none placeholder:text-slate-500"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={processing || !videoUrl.trim()}
                            className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-medium transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {processing ? (
                                <>
                                    <Loader2
                                        size={18}
                                        className="animate-spin"
                                    />
                                    Processing...
                                </>
                            ) : (
                                <>
                                    <Plus size={18} />
                                    Add Video
                                </>
                            )}
                        </button>
                    </form>

                    {/* Processing information */}
                    {processing && (
                        <div className="mt-5 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-4">

                            <div className="flex items-center gap-3">
                                <Loader2
                                    size={20}
                                    className="animate-spin text-indigo-400"
                                />

                                <p className="text-sm font-medium text-indigo-300">
                                    Adding video to your knowledge base...
                                </p>
                            </div>

                            <p className="mt-2 text-xs leading-6 text-slate-400">
                                RecallIt is extracting the transcript,
                                splitting it into chunks, generating embeddings
                                and storing them in the knowledge base.
                                Longer videos may take several minutes.
                            </p>
                        </div>
                    )}
                </div>

                {/* Video library */}
                <div className="mb-6 flex items-center justify-between">

                    <h2 className="text-lg font-semibold">
                        Saved Videos
                    </h2>

                    <span className="text-sm text-slate-400">
                        {videos.length} videos
                    </span>
                </div>

                {/* Loading state */}
                {loading ? (
                    <div className="flex flex-col items-center py-20">

                        <Loader2
                            size={32}
                            className="mb-4 animate-spin text-indigo-400"
                        />

                        <p className="text-sm text-slate-400">
                            Loading your videos...
                        </p>
                    </div>

                ) : videos.length === 0 ? (

                    /* Empty state */
                    <div className="rounded-2xl border border-slate-800 bg-slate-900 py-16 text-center">

                        <Youtube
                            size={45}
                            className="mx-auto mb-4 text-slate-500"
                        />

                        <h3 className="font-semibold">
                            No videos added yet
                        </h3>

                        <p className="mt-2 text-sm text-slate-400">
                            Add your first YouTube video to get started.
                        </p>
                    </div>

                ) : (

                    /* Video cards */
                    <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">

                        {videos.map((video) => (
                            <div
                                key={video._id}
                                className="group overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 transition hover:border-indigo-500/30"
                            >

                                {/* Thumbnail */}
                                <a
                                    href={video.videoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="relative block aspect-video overflow-hidden bg-slate-800"
                                >
                                    <img
                                        src={
                                            video.thumbnail ||
                                            `https://img.youtube.com/vi/${video.videoId}/hqdefault.jpg`
                                        }
                                        alt={video.title || "YouTube video"}
                                        loading="lazy"
                                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                    />

                                    <div className="absolute inset-0 flex items-center justify-center bg-black/20">

                                        <div className="rounded-full bg-black/60 p-4 backdrop-blur-sm">
                                            <Play
                                                size={23}
                                                fill="currentColor"
                                            />
                                        </div>
                                    </div>
                                </a>

                                {/* Video information */}
                                <div className="p-5">

                                    <div className="mb-3 flex items-center justify-between gap-2">

                                        <span className="text-xs text-slate-500">
                                            {video.channelName || "YouTube"}
                                        </span>

                                        <span
                                            className={`rounded-full px-3 py-1 text-[11px] capitalize ${statusStyles[video.status] ||
                                                "bg-slate-800 text-slate-400"
                                                }`}
                                        >
                                            {video.status}
                                        </span>
                                    </div>

                                    <h3
                                        title={video.title}
                                        className="min-h-12 line-clamp-2 font-semibold leading-6"
                                    >
                                        {video.title || "Untitled Video"}
                                    </h3>

                                    <div className="my-4 flex items-center gap-2 text-xs text-slate-500">
                                        <Clock size={14} />

                                        Added{" "}
                                        {new Date(video.createdAt).toLocaleDateString()}
                                    </div>

                                    {/* Ask AI button */}
                                    <button
                                        onClick={() => handleAskAI(video)}
                                        disabled={video.status !== "completed" || deletingId === video._id}
                                        className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-medium transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                        <MessageSquare size={17} />
                                        Ask AI about this video
                                    </button>

                                    {/* Secondary actions */}
                                    <div className="flex gap-2">

                                        <button
                                            onClick={() => handleView(video._id)}
                                            disabled={
                                                viewingId !== null ||
                                                deletingId === video._id ||
                                                video.status !== "completed"
                                            }
                                            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 py-2.5 text-xs text-slate-300 transition hover:bg-slate-800 disabled:opacity-40"
                                        >
                                            {viewingId === video._id ? (
                                                <Loader2
                                                    size={15}
                                                    className="animate-spin"
                                                />
                                            ) : (
                                                <FileText size={15} />
                                            )}

                                            Transcript
                                        </button>

                                        <a
                                            href={video.videoUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            title="Open YouTube"
                                            className="flex items-center justify-center rounded-xl border border-slate-700 px-3 text-slate-400 hover:bg-slate-800"
                                        >
                                            <ExternalLink size={16} />
                                        </a>

                                        <button
                                            onClick={() => handleDelete(video._id)}
                                            disabled={
                                                deletingId !== null ||
                                                viewingId !== null ||
                                                video.status === "processing" ||
                                                video.status === "pending"
                                            }
                                            title="Delete video"
                                            className="rounded-xl bg-red-500/10 px-3 text-red-400 transition hover:bg-red-500/20 disabled:opacity-40"
                                        >
                                            {deletingId === video._id ? (
                                                <Loader2
                                                    size={17}
                                                    className="animate-spin"
                                                />
                                            ) : (
                                                <Trash2 size={17} />
                                            )}
                                        </button>

                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Transcript modal */}
                {selectedVideo && (
                    <div
                        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
                        onClick={() => setSelectedVideo(null)}
                    >
                        <div
                            role="dialog"
                            aria-modal="true"
                            aria-label="Video transcript"
                            className="flex max-h-[85vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
                            onClick={(e) => e.stopPropagation()}
                        >

                            {/* Modal header */}
                            <div className="flex items-start justify-between gap-4 border-b border-slate-800 p-6">

                                <div>
                                    <h2 className="text-lg font-semibold">
                                        {selectedVideo.video.title}
                                    </h2>

                                    <p className="mt-2 text-xs text-slate-400">
                                        {selectedVideo.totalChunks} transcript chunks
                                    </p>
                                </div>

                                <button
                                    onClick={() => setSelectedVideo(null)}
                                    className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                                >
                                    <X size={22} />
                                </button>
                            </div>

                            {/* Transcript chunks */}
                            <div className="flex-1 space-y-4 overflow-y-auto p-6">

                                {selectedVideo.chunks.map((chunk) => (
                                    <div
                                        key={chunk.chunkIndex}
                                        className="rounded-xl border border-slate-800 bg-slate-950 p-4"
                                    >

                                        <div className="mb-3 flex items-center justify-between gap-3">

                                            <span className="text-xs text-slate-500">
                                                Chunk {chunk.chunkIndex + 1}
                                            </span>

                                            <a
                                                href={getTimestampUrl(
                                                    selectedVideo.video.videoUrl,
                                                    chunk.startTime
                                                )}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="flex items-center gap-2 rounded-lg bg-indigo-500/10 px-3 py-1.5 text-xs text-indigo-400 hover:bg-indigo-500/20"
                                            >
                                                <Play size={12} />

                                                {formatTimestamp(chunk.startTime)}
                                                {" - "}
                                                {formatTimestamp(chunk.endTime)}
                                            </a>
                                        </div>

                                        <p className="whitespace-pre-wrap text-sm leading-7 text-slate-300">
                                            {chunk.text}
                                        </p>

                                    </div>
                                ))}
                            </div>

                            {/* Modal footer */}
                            <div className="border-t border-slate-800 p-4">

                                <button
                                    onClick={() =>
                                        handleAskAI(selectedVideo.video)
                                    }
                                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-medium hover:bg-indigo-500"
                                >
                                    <MessageSquare size={17} />
                                    Ask AI about this video
                                </button>

                            </div>
                        </div>
                    </div>
                )}

            </div>
        </div>
    );
};

export default YouTube;
