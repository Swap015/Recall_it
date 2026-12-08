
import { useState } from "react";
import { useNavigate } from "react-router";

import {
    Search as SearchIcon,
    FileText,
    Brain,
    Play,
    Loader2,
    ArrowLeft,
    ExternalLink,
    Layers,
} from "lucide-react";

import api from "../services/api";

const filters = [
    { label: "All Sources", value: "all", icon: Layers },
    { label: "PDFs", value: "pdf", icon: FileText },
    { label: "Memories", value: "memory", icon: Brain },
    { label: "YouTube", value: "youtube", icon: Play },
];

// Convert seconds into readable timestamps
const formatTimestamp = (seconds) => {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));

    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;

    return hours > 0
        ? `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
        : `${minutes}:${String(secs).padStart(2, "0")}`;
};

// Generate YouTube timestamp URL
const getTimestampUrl = (videoUrl, seconds) => {
    try {
        const url = new URL(videoUrl);

        const allowedHosts = [
            "youtube.com",
            "www.youtube.com",
            "m.youtube.com",
            "youtu.be",
        ];

        if (
            url.protocol !== "https:" ||
            !allowedHosts.includes(url.hostname)
        ) {
            return null;
        }

        if (
            seconds != null &&
            Number.isFinite(Number(seconds)) &&
            Number(seconds) >= 0
        ) {
            url.searchParams.set(
                "t",
                `${Math.floor(Number(seconds))}s`
            );
        }

        return url.toString();
    } catch {
        return null;
    }
};

// Reusable search result card
const SearchResultCard = ({ result }) => {
    let Icon;
    let title;
    let label;
    let iconColor;
    let iconBackground;

    switch (result.sourceType) {
        case "pdf":
            Icon = FileText;
            title = result.documentTitle || "PDF Document";
            label = "PDF Document";
            iconColor = "text-indigo-400";
            iconBackground = "bg-indigo-500/10";
            break;

        case "memory":
            Icon = Brain;
            title = result.topic || "Saved Memory";
            label = "Saved Memory";
            iconColor = "text-violet-400";
            iconBackground = "bg-violet-500/10";
            break;

        case "youtube":
            Icon = Play;
            title = result.videoTitle || "YouTube Video";
            label = "YouTube Video";
            iconColor = "text-red-400";
            iconBackground = "bg-red-500/10";
            break;

        default:
            return null;
    }

    const timestampUrl =
        result.sourceType === "youtube"
            ? getTimestampUrl(
                result.videoUrl,
                result.startTime
            )
            : null;

    return (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5 transition hover:border-indigo-500/40">

            {/* Result header */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">

                <div className="flex min-w-0 items-center gap-3">

                    <div
                        className={`shrink-0 rounded-xl p-3 ${iconBackground}`}
                    >
                        <Icon
                            size={21}
                            className={iconColor}
                        />
                    </div>

                    <div className="min-w-0">
                        <h3 className="break-words text-sm font-semibold text-white">
                            {title}
                        </h3>

                        <p className={`mt-1 text-xs ${iconColor}`}>
                            {label}
                        </p>
                    </div>

                </div>

                {/* Similarity score */}
                <span
                    title="Cosine similarity score"
                    className="rounded-full bg-indigo-500/10 px-3 py-1.5 text-xs text-indigo-400"
                >
                    Similarity {Number(result.score).toFixed(3)}
                </span>

            </div>

            {/* Retrieved content */}
            <p className="whitespace-pre-wrap text-sm leading-7 text-slate-300">
                {result.text}
            </p>

            {/* Source-specific metadata */}
            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-800 pt-4 text-xs text-slate-400">

                {/* PDF metadata */}
                {result.sourceType === "pdf" && (
                    <>
                        <span className="rounded-lg bg-indigo-500/10 px-3 py-1.5 text-indigo-400">
                            Page {result.pageNumber ?? "Unknown"}
                        </span>

                        {result.chunkIndex != null && (
                            <span>
                                Chunk {result.chunkIndex + 1}
                            </span>
                        )}

                        {result.originalFileName && (
                            <span>
                                {result.originalFileName}
                            </span>
                        )}
                    </>
                )}

                {/* Memory metadata */}
                {result.sourceType === "memory" && (
                    <>
                        <span className="rounded-lg bg-violet-500/10 px-3 py-1.5 text-violet-400">
                            {result.topic || "General"}
                        </span>

                        <span>
                            {result.memorySourceType || "Saved memory"}
                        </span>
                    </>
                )}

                {/* YouTube metadata */}
                {result.sourceType === "youtube" && (
                    <>
                        {timestampUrl && (
                            <a
                                href={timestampUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-2 rounded-lg bg-red-500/10 px-3 py-2 text-red-400 transition hover:bg-red-500/20"
                            >
                                <Play size={13} />

                                {result.startTime != null
                                    ? `Watch at ${formatTimestamp(result.startTime)}`
                                    : "Watch video"}

                                <ExternalLink size={13} />
                            </a>
                        )}

                        {result.endTime != null && (
                            <span>
                                Ends at {formatTimestamp(result.endTime)}
                            </span>
                        )}

                        {result.chunkIndex != null && (
                            <span>
                                Chunk {result.chunkIndex + 1}
                            </span>
                        )}
                    </>
                )}

            </div>

        </div>
    );
};

const Search = () => {
    const navigate = useNavigate();

    const [query, setQuery] = useState("");
    const [sourceType, setSourceType] = useState("all");

    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);
    const [error, setError] = useState("");

    const [lastQuery, setLastQuery] = useState("");

    // Search backend
    const performSearch = async (
        searchQuery,
        selectedSource
    ) => {
        if (!searchQuery.trim() || loading) return;

        try {
            setLoading(true);
            setError("");
            setSearched(false);
            setResults([]);

            const response = await api.get("/search", {
                params: {
                    q: searchQuery.trim(),
                    sourceType: selectedSource,
                    limit: 10,
                },
            });

            setResults(response.data.results || []);
            setLastQuery(searchQuery.trim());
            setSearched(true);

        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Something went wrong while searching."
            );
        } finally {
            setLoading(false);
        }
    };

    // Search form submission
    const handleSearch = async (e) => {
        e.preventDefault();

        await performSearch(query, sourceType);
    };

    // Search again when source filter changes
    const handleFilterChange = async (selectedSource) => {
        if (loading || selectedSource === sourceType) return;

        setSourceType(selectedSource);

        if (searched && lastQuery) {
            await performSearch(lastQuery, selectedSource);
        }
    };

    return (
        <div className="min-h-screen bg-slate-950 p-6 text-white md:p-10">

            <div className="mx-auto max-w-5xl">

                {/* Back button */}
                <nav
                    aria-label="Breadcrumb"
                    className="mb-8 flex items-center gap-3 border-b border-slate-800/80 pb-4"
                >
                    <button
                        type="button"
                        onClick={() => navigate("/dashboard")}
                        aria-label="Back to dashboard"
                        className="
            flex h-9 w-9 shrink-0
            items-center justify-center
            rounded-lg border border-slate-800
            text-slate-400
            transition-all duration-200
            hover:border-slate-600
            hover:bg-slate-800/60
            hover:text-white
        "
                    >
                        <ArrowLeft size={17} strokeWidth={1.7} />
                    </button>

                    <div className="flex items-center gap-2 text-sm">
                        <button
                            type="button"
                            onClick={() => navigate("/dashboard")}
                            className="text-slate-500 transition-colors hover:text-slate-200"
                        >
                            Dashboard
                        </button>

                        <span className="text-slate-600">/</span>

                        <span
                            aria-current="page"
                            className="font-semibold text-slate-200"
                        >
                            Semantic Search
                        </span>
                    </div>
                </nav>

                {/* Header */}
                <div className="mb-8 flex items-center gap-4">

                    <div className="rounded-2xl border border-indigo-500/20 bg-indigo-500/10 p-4">
                        <SearchIcon
                            size={28}
                            className="text-indigo-400"
                        />
                    </div>

                    <div>
                        <h1 className="text-2xl font-bold md:text-3xl">
                            Semantic Search
                        </h1>

                        <p className="mt-2 text-sm text-slate-400">
                            Discover relevant information across your entire knowledge base.
                        </p>
                    </div>

                </div>

                {/* Search form */}
                <form
                    onSubmit={handleSearch}
                    className="mb-5 flex flex-col gap-3 sm:flex-row"
                >

                    <div className="flex flex-1 items-center gap-3 rounded-xl border border-slate-700 bg-slate-900 px-4 focus-within:border-indigo-500">

                        <SearchIcon
                            size={20}
                            className="shrink-0 text-slate-400"
                        />

                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="e.g. How does JavaScript handle asynchronous operations?"
                            disabled={loading}
                            maxLength={1000}
                            className="w-full bg-transparent py-4 text-sm text-white outline-none placeholder:text-slate-500"
                        />

                    </div>

                    <button
                        type="submit"
                        disabled={loading || !query.trim()}
                        className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-medium transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {loading ? (
                            <>
                                <Loader2
                                    size={17}
                                    className="animate-spin"
                                />
                                Searching...
                            </>
                        ) : (
                            <>
                                <SearchIcon size={17} />
                                Search
                            </>
                        )}
                    </button>

                </form>

                {/* Source filters */}
                <div className="mb-8 flex flex-wrap gap-2">

                    {filters.map((filter) => {
                        const Icon = filter.icon;

                        return (
                            <button
                                key={filter.value}
                                disabled={loading}
                                aria-pressed={sourceType === filter.value}
                                onClick={() =>
                                    handleFilterChange(filter.value)
                                }
                                className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium transition disabled:opacity-50 ${sourceType === filter.value
                                    ? "border-indigo-500 bg-indigo-500/15 text-indigo-300"
                                    : "border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-600 hover:text-white"
                                    }`}
                            >
                                <Icon size={15} />
                                {filter.label}
                            </button>
                        );
                    })}

                </div>

                {/* Error state */}
                {error && (
                    <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
                        {error}
                    </div>
                )}

                {/* Loading state */}
                {loading && (
                    <div className="flex flex-col items-center py-20 text-slate-400">

                        <Loader2
                            size={32}
                            className="mb-4 animate-spin text-indigo-400"
                        />

                        <p className="text-sm">
                            Finding relevant knowledge...
                        </p>

                        <p className="mt-2 text-xs text-slate-500">
                            Searching your selected knowledge sources.
                        </p>

                    </div>
                )}

                {/* Search results */}
                {!loading && searched && (
                    <div>

                        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

                            <div>
                                <h2 className="font-semibold">
                                    Search Results
                                </h2>

                                <p className="mt-1 text-xs text-slate-500">
                                    Results for "{lastQuery}"
                                </p>
                            </div>

                            <span className="text-sm text-slate-400">
                                {results.length} results found
                            </span>

                        </div>

                        {results.length === 0 ? (
                            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center">

                                <SearchIcon
                                    size={36}
                                    className="mx-auto mb-4 text-slate-500"
                                />

                                <p className="font-medium">
                                    No relevant results found
                                </p>

                                <p className="mt-2 text-sm text-slate-400">
                                    Try a different search query or select another source.
                                </p>

                            </div>
                        ) : (
                            <div className="space-y-4">

                                {results.map((result, index) => (
                                    <SearchResultCard
                                        key={`${result.sourceType}-${result.documentId || result.memoryId || result.videoRecordId || "source"}-${result.chunkIndex ?? index}-${index}`}
                                        result={result}
                                    />
                                ))}

                            </div>
                        )}

                    </div>
                )}

                {/* Initial empty state */}
                {!loading && !searched && !error && (
                    <div className="py-16 text-center">

                        <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl border border-slate-800 bg-slate-900">

                            <SearchIcon
                                size={36}
                                className="text-indigo-400"
                            />

                        </div>

                        <h2 className="text-lg font-medium text-slate-300">
                            Search your personal knowledge
                        </h2>

                        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-500">
                            Find concepts, explanations and information
                            from your saved memories, PDF documents
                            and YouTube videos.
                        </p>

                        <div className="mt-6 flex flex-wrap justify-center gap-3">

                            <span className="flex items-center gap-2 rounded-xl border border-slate-800 px-4 py-2 text-xs text-indigo-400">
                                <FileText size={15} />
                                PDF Documents
                            </span>

                            <span className="flex items-center gap-2 rounded-xl border border-slate-800 px-4 py-2 text-xs text-violet-400">
                                <Brain size={15} />
                                Saved Memories
                            </span>

                            <span className="flex items-center gap-2 rounded-xl border border-slate-800 px-4 py-2 text-xs text-red-400">
                                <Play size={15} />
                                YouTube Videos
                            </span>

                        </div>

                    </div>
                )}

            </div>

        </div>
    );
};

export default Search;
