
import { useEffect, useState } from "react";
import {
    ArrowLeft,
    FileText,
    Clock,
    Search,
    Pencil,
    X,
    Trash2,
    Layers,
    BookOpen,
    Video,
    LayoutGrid,
    List,
    ChevronDown,
    ChevronUp,
    Check,
    Loader2,
    SlidersHorizontal,
    Database,
    AlertCircle,
    ArrowUpRight,
} from "lucide-react";
import { useNavigate } from "react-router";
import api from "../services/api";

const getSourceConfig = (source) => {
    switch (source?.toLowerCase()) {
        case "youtube":
        case "video":
            return {
                icon: Video,
                label: "YouTube",
                style: "bg-red-500/10 text-red-400",
            };

        case "pdf":
            return {
                icon: FileText,
                label: "PDF Document",
                style: "bg-amber-500/10 text-amber-400",
            };

        case "note":
            return {
                icon: BookOpen,
                label: "Personal Note",
                style: "bg-indigo-500/10 text-indigo-400",
            };

        default:
            return {
                icon: FileText,
                label: source || "Memory",
                style: "bg-slate-800 text-slate-400",
            };
    }
};

function Memories() {
    const navigate = useNavigate();

    const [memories, setMemories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");

    const [deletingId, setDeletingId] = useState(null);
    const [editingId, setEditingId] = useState(null);
    const [saving, setSaving] = useState(false);

    const [topicFilter, setTopicFilter] = useState("all");
    const [sourceFilter, setSourceFilter] = useState("all");
    const [view, setView] = useState("grid");
    const [expandedIds, setExpandedIds] = useState([]);

    const [editForm, setEditForm] = useState({
        text: "",
        topic: "",
    });

    // Unique topics
    const topics = [
        ...new Map(
            memories.map((memory) => {
                const topic =
                    (memory.topic || "General").trim() || "General";

                return [topic.toLowerCase(), topic];
            })
        ).values(),
    ];

    // Unique source types
    const sourceTypes = [
        ...new Set(
            memories.map((memory) => memory.sourceType).filter(Boolean)
        ),
    ];

    // Fetch memories
    useEffect(() => {
        const fetchMemories = async () => {
            try {
                setLoading(true);
                setError("");

                const response = await api.get("/memories");

                setMemories(response.data.data || []);
            } catch (error) {
                setError(
                    error.response?.data?.message ||
                    "Failed to load memories."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchMemories();
    }, []);

    // Delete memory
    const handleDelete = async (memoryId) => {
        const confirmDelete = window.confirm(
            "Delete this memory? This action cannot be undone."
        );

        if (!confirmDelete) return;

        try {
            setDeletingId(memoryId);
            setError("");

            await api.delete(`/memories/${memoryId}`);

            setMemories((prev) =>
                prev.filter((memory) => memory._id !== memoryId)
            );

            if (editingId === memoryId) {
                handleCancelEdit();
            }
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Failed to delete memory."
            );
        } finally {
            setDeletingId(null);
        }
    };

    // Start editing
    const handleEdit = (memory) => {
        setEditingId(memory._id);

        setEditForm({
            text: memory.text || "",
            topic: memory.topic || "General",
        });

        setError("");
    };

    // Cancel editing
    const handleCancelEdit = () => {
        setEditingId(null);

        setEditForm({
            text: "",
            topic: "",
        });
    };

    // Update memory
    const handleUpdate = async (memoryId) => {
        if (!editForm.text.trim()) {
            setError("Memory text cannot be empty.");
            return;
        }

        try {
            setSaving(true);
            setError("");

            const response = await api.patch(
                `/memories/${memoryId}`,
                {
                    text: editForm.text,
                    topic: editForm.topic.trim() || "General",
                }
            );

            setMemories((prev) =>
                prev.map((memory) =>
                    memory._id === memoryId
                        ? response.data.data
                        : memory
                )
            );

            handleCancelEdit();
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Failed to update memory."
            );
        } finally {
            setSaving(false);
        }
    };

    // Expand or collapse memory
    const toggleExpand = (memoryId) => {
        setExpandedIds((prev) =>
            prev.includes(memoryId)
                ? prev.filter((id) => id !== memoryId)
                : [...prev, memoryId]
        );
    };

    // Reset filters
    const resetFilters = () => {
        setSearch("");
        setTopicFilter("all");
        setSourceFilter("all");
    };

    const hasActiveFilters =
        search.trim() !== "" ||
        topicFilter !== "all" ||
        sourceFilter !== "all";

    // Search and filter memories
    const filteredMemories = memories.filter((memory) => {
        const searchText = search.trim().toLowerCase();

        const matchesSearch =
            (memory.text || "").toLowerCase().includes(searchText) ||
            (memory.topic || "General")
                .toLowerCase()
                .includes(searchText);

        const matchesTopic =
            topicFilter === "all" ||
            ((memory.topic || "General").trim() || "General")
                .toLowerCase() === topicFilter.toLowerCase();

        const matchesSource =
            sourceFilter === "all" ||
            memory.sourceType === sourceFilter;

        return matchesSearch && matchesTopic && matchesSource;
    });

    const stats = [
        {
            label: "Total memories",
            value: memories.length,
            icon: Database,
            style: "bg-indigo-500/10 text-indigo-400",
        },
        {
            label: "Knowledge topics",
            value: topics.length,
            icon: Layers,
            style: "bg-violet-500/10 text-violet-400",
        },
        {
            label: "Source types",
            value: sourceTypes.length,
            icon: BookOpen,
            style: "bg-emerald-500/10 text-emerald-400",
        },
    ];

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100">

            {/* Top Navigation */}
            <header className="border-b border-slate-800/80 bg-slate-950">

                <div className="max-w-7xl mx-auto px-5 sm:px-8 py-4 flex items-center justify-between">

                    <div className="flex items-center gap-3">

                        <button
                            onClick={() => navigate("/dashboard")}
                            aria-label="Back to dashboard"
                            className="p-2 rounded-lg border border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800 transition"
                        >
                            <ArrowLeft size={17} />
                        </button>

                        <div className="flex items-center gap-2 text-sm">

                            <button
                                onClick={() => navigate("/dashboard")}
                                className="text-slate-500 hover:text-slate-200 transition"
                            >
                                Dashboard
                            </button>

                            <span className="text-slate-700">/</span>

                            <span className="text-slate-200 font-medium">
                                My Memories
                            </span>

                        </div>
                    </div>

                    <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
                        <span className="w-2 h-2 rounded-full bg-indigo-400" />
                        Personal workspace
                    </div>

                </div>
            </header>

            <main className="max-w-7xl mx-auto px-5 sm:px-8 py-8 md:py-12">

                {/* Page Header */}
                <section className="relative mb-7 overflow-hidden py-4">

                    <div className="absolute -right-20 -top-24 w-72 h-72 blur-3xl pointer-events-none" />

                    <div className="relative flex items-center justify-between gap-5">

                        <div>

                            <div className="flex items-center gap-2 text-xs font-medium tracking-widest uppercase text-indigo-400 mb-4">
                                <Layers size={14} />
                                Your knowledge library
                            </div>

                            <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-white">
                                My Memories
                            </h1>

                            <p className="text-sm md:text-base text-slate-400 mt-3 max-w-lg leading-relaxed">
                                Everything you've learned, collected and
                                saved. Organized in one intelligent
                                knowledge space.
                            </p>

                        </div>

                        <div className="hidden md:flex items-center justify-center w-24 h-24 rounded-3xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-400">
                            <BookOpen size={42} strokeWidth={1.4} />
                        </div>

                    </div>
                </section>

                {/* Statistics */}
                <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-9">

                    {stats.map((stat) => {
                        const Icon = stat.icon;

                        return (
                            <div
                                key={stat.label}
                                className="flex items-center gap-4 bg-slate-900/60 border border-slate-800 rounded-xl px-5 py-5"
                            >
                                <div
                                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${stat.style}`}
                                >
                                    <Icon size={20} />
                                </div>

                                <div>
                                    <p className="text-xs text-slate-400 mb-1">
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

                {/* Library Heading */}
                <div className="flex items-center justify-between gap-3 mb-5">

                    <div>
                        <h2 className="text-lg font-semibold">
                            Your collection
                        </h2>

                        <p className="text-sm text-slate-500 mt-1">
                            Browse and manage your saved knowledge.
                        </p>
                    </div>

                    {/* View Switcher */}
                    <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-900 border border-slate-800">

                        <button
                            onClick={() => setView("grid")}
                            title="Grid view"
                            aria-label="Grid view"
                            aria-pressed={view === "grid"}
                            className={`p-2 rounded-md transition ${view === "grid"
                                ? "bg-slate-700 text-white"
                                : "text-slate-500 hover:text-white"
                                }`}
                        >
                            <LayoutGrid size={17} />
                        </button>

                        <button
                            onClick={() => setView("list")}
                            title="List view"
                            aria-label="List view"
                            aria-pressed={view === "list"}
                            className={`p-2 rounded-md transition ${view === "list"
                                ? "bg-slate-700 text-white"
                                : "text-slate-500 hover:text-white"
                                }`}
                        >
                            <List size={18} />
                        </button>

                    </div>

                </div>

                {/* Search and Filters */}
                <section className="flex flex-col lg:flex-row gap-3 p-3 bg-slate-900/50 border border-slate-800 rounded-xl">

                    {/* Search */}
                    <div className="relative flex-1">

                        <Search
                            size={18}
                            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                        />

                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search your memories..."
                            aria-label="Search memories"
                            className="w-full h-11 bg-slate-950 border border-slate-800 rounded-lg pl-11 pr-10 text-sm placeholder:text-slate-600 outline-none focus:border-indigo-500 transition"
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

                    {/* Filters */}
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">

                        <SlidersHorizontal
                            size={17}
                            className="hidden sm:block text-slate-500 mx-2"
                        />

                        <select
                            value={topicFilter}
                            onChange={(e) =>
                                setTopicFilter(e.target.value)
                            }
                            aria-label="Filter by topic"
                            className="flex-1 sm:flex-none sm:w-40 h-11 px-3 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-300 outline-none focus:border-indigo-500 cursor-pointer"
                        >
                            <option value="all">All topics</option>

                            {topics.map((topic) => (
                                <option key={topic} value={topic}>
                                    {topic}
                                </option>
                            ))}
                        </select>

                        <select
                            value={sourceFilter}
                            onChange={(e) =>
                                setSourceFilter(e.target.value)
                            }
                            aria-label="Filter by source"
                            className="flex-1 sm:flex-none sm:w-40 h-11 px-3 rounded-lg bg-slate-950 border border-slate-800 text-sm text-slate-300 outline-none focus:border-indigo-500 cursor-pointer"
                        >
                            <option value="all">All sources</option>

                            {sourceTypes.map((source) => (
                                <option key={source} value={source}>
                                    {getSourceConfig(source).label}
                                </option>
                            ))}
                        </select>

                    </div>
                </section>

                {/* Results Count */}
                <div className="flex items-center justify-between py-5">

                    <p className="text-xs text-slate-500">
                        {loading ? (
                            "Loading collection..."
                        ) : (
                            <>
                                Showing{" "}
                                <span className="text-slate-300 font-medium">
                                    {filteredMemories.length}
                                </span>{" "}
                                of {memories.length} memories
                            </>
                        )}
                    </p>

                    {hasActiveFilters && (
                        <button
                            onClick={resetFilters}
                            className="flex items-center gap-1.5 text-xs text-indigo-400 hover:text-indigo-300"
                        >
                            <X size={13} />
                            Clear filters
                        </button>
                    )}

                </div>

                {/* Error */}
                {error && (
                    <div
                        role="alert"
                        className="flex items-start gap-3 p-4 mb-5 rounded-xl border border-red-500/20 bg-red-500/5 text-red-400 text-sm"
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

                {/* Loading Skeletons */}
                {loading && (
                    <div
                        className={`grid gap-4 ${view === "grid"
                            ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
                            : "grid-cols-1"
                            }`}
                    >
                        {Array.from({ length: 6 }).map((_, index) => (
                            <div
                                key={index}
                                className="animate-pulse bg-slate-900/60 border border-slate-800 rounded-xl p-5"
                            >
                                <div className="flex items-center gap-3 mb-6">
                                    <div className="w-10 h-10 bg-slate-800 rounded-lg" />
                                    <div className="space-y-2 flex-1">
                                        <div className="h-3 w-24 bg-slate-800 rounded" />
                                        <div className="h-2 w-16 bg-slate-800 rounded" />
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <div className="h-3 bg-slate-800 rounded" />
                                    <div className="h-3 bg-slate-800 rounded" />
                                    <div className="h-3 w-2/3 bg-slate-800 rounded" />
                                </div>

                                <div className="mt-7 pt-4 border-t border-slate-800">
                                    <div className="h-3 w-24 bg-slate-800 rounded" />
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {/* Empty State */}
                {!loading && !error && filteredMemories.length === 0 && (
                    <div className="flex flex-col items-center justify-center text-center py-20 px-6 rounded-2xl border border-dashed border-slate-800 bg-slate-900/30">

                        <div className="w-16 h-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500 mb-5">
                            {hasActiveFilters ? (
                                <Search size={27} />
                            ) : (
                                <BookOpen size={27} />
                            )}
                        </div>

                        <h3 className="text-lg font-semibold text-slate-200">
                            {memories.length === 0
                                ? "Your knowledge starts here"
                                : "No matching memories"}
                        </h3>

                        <p className="text-sm text-slate-500 max-w-sm mt-2 leading-relaxed">
                            {memories.length === 0
                                ? "Save notes, documents and useful information to build your personal knowledge library."
                                : "Try a different search term or adjust your filters to find what you're looking for."}
                        </p>

                        <button
                            onClick={
                                memories.length === 0
                                    ? () => navigate("/dashboard")
                                    : resetFilters
                            }
                            className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-sm font-medium rounded-lg transition"
                        >
                            {memories.length === 0
                                ? "Go to Dashboard"
                                : "Reset filters"}

                            {memories.length === 0 && (
                                <ArrowUpRight size={16} />
                            )}
                        </button>

                    </div>
                )}

                {/* Memory Collection */}
                {!loading && filteredMemories.length > 0 && (
                    <div
                        className={`grid gap-4 items-start ${view === "grid"
                            ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
                            : "grid-cols-1"
                            }`}
                    >

                        {filteredMemories.map((memory) => {
                            const source = getSourceConfig(
                                memory.sourceType
                            );

                            const SourceIcon = source.icon;

                            const isEditing =
                                editingId === memory._id;

                            const isExpanded =
                                expandedIds.includes(memory._id);

                            const isDeleting =
                                deletingId === memory._id;

                            const memoryText = memory.text || "";

                            const previewLength =
                                view === "grid" ? 220 : 420;

                            const isLong =
                                memoryText.length > previewLength;

                            const displayText =
                                isExpanded || !isLong
                                    ? memoryText
                                    : memoryText.slice(
                                        0,
                                        previewLength
                                    ) + "...";

                            return (
                                <article
                                    key={memory._id}
                                    className={`group relative min-w-0 flex flex-col rounded-xl border bg-slate-900/70 p-5 transition-all duration-200 ${isEditing
                                        ? "border-indigo-500/60 ring-1 ring-indigo-500/10"
                                        : "border-slate-800 hover:border-slate-600 hover:bg-slate-900"
                                        } ${isDeleting
                                            ? "opacity-50"
                                            : ""
                                        }`}
                                >

                                    {/* Card Header */}
                                    <div className="flex items-start justify-between gap-3 mb-5">

                                        <div className="flex items-center gap-3 min-w-0">

                                            <div
                                                className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${source.style}`}
                                            >
                                                <SourceIcon size={19} />
                                            </div>

                                            <div className="min-w-0">

                                                <h3
                                                    title={memory.topic || "General"}
                                                    className="text-sm font-semibold text-slate-100 truncate"
                                                >
                                                    {memory.topic || "General"}
                                                </h3>

                                                <p className="text-xs text-slate-500 mt-1">
                                                    {source.label}
                                                </p>

                                            </div>
                                        </div>

                                        {/* Card Actions */}
                                        <div className="flex items-center gap-1 shrink-0">

                                            <button
                                                onClick={() =>
                                                    handleEdit(memory)
                                                }
                                                disabled={
                                                    saving ||
                                                    deletingId !== null ||
                                                    isEditing
                                                }
                                                title="Edit memory"
                                                aria-label="Edit memory"
                                                className="p-2 rounded-lg text-slate-500 hover:text-indigo-400 hover:bg-indigo-500/10 disabled:opacity-30 transition"
                                            >
                                                <Pencil size={15} />
                                            </button>

                                            <button
                                                onClick={() =>
                                                    handleDelete(memory._id)
                                                }
                                                disabled={
                                                    deletingId !== null ||
                                                    saving
                                                }
                                                title="Delete memory"
                                                aria-label="Delete memory"
                                                className="p-2 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 disabled:opacity-30 transition"
                                            >
                                                {isDeleting ? (
                                                    <Loader2
                                                        size={15}
                                                        className="animate-spin"
                                                    />
                                                ) : (
                                                    <Trash2 size={15} />
                                                )}
                                            </button>

                                        </div>
                                    </div>

                                    {/* Edit Mode */}
                                    {isEditing ? (
                                        <div className="space-y-4">

                                            <label className="block">

                                                <span className="block text-xs font-medium text-slate-400 mb-2">
                                                    Topic
                                                </span>

                                                <input
                                                    value={editForm.topic}
                                                    onChange={(e) =>
                                                        setEditForm((prev) => ({
                                                            ...prev,
                                                            topic: e.target.value,
                                                        }))
                                                    }
                                                    placeholder="Enter topic"
                                                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
                                                />

                                            </label>

                                            <label className="block">

                                                <span className="block text-xs font-medium text-slate-400 mb-2">
                                                    Memory content
                                                </span>

                                                <textarea
                                                    value={editForm.text}
                                                    onChange={(e) =>
                                                        setEditForm((prev) => ({
                                                            ...prev,
                                                            text: e.target.value,
                                                        }))
                                                    }
                                                    rows={7}
                                                    className="w-full bg-slate-950 border border-slate-700 rounded-lg p-3 text-sm leading-relaxed outline-none focus:border-indigo-500 resize-y"
                                                />

                                            </label>

                                            <div className="flex items-center justify-end gap-2">

                                                <button
                                                    onClick={handleCancelEdit}
                                                    disabled={saving}
                                                    className="px-3 py-2 text-xs font-medium text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
                                                >
                                                    Cancel
                                                </button>

                                                <button
                                                    onClick={() =>
                                                        handleUpdate(memory._id)
                                                    }
                                                    disabled={saving}
                                                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-lg text-xs font-medium transition"
                                                >
                                                    {saving ? (
                                                        <Loader2
                                                            size={14}
                                                            className="animate-spin"
                                                        />
                                                    ) : (
                                                        <Check size={14} />
                                                    )}

                                                    {saving
                                                        ? "Saving..."
                                                        : "Save changes"}
                                                </button>

                                            </div>

                                        </div>
                                    ) : (
                                        <div className="flex-1">

                                            {/* Memory Content */}
                                            <p
                                                className={`text-sm text-slate-300 leading-7 whitespace-pre-wrap break-words ${view === "grid" &&
                                                    !isExpanded
                                                    ? "min-h-28"
                                                    : ""
                                                    }`}
                                            >
                                                {displayText}
                                            </p>

                                            {/* Expand / Collapse */}
                                            {isLong && (
                                                <button
                                                    onClick={() =>
                                                        toggleExpand(memory._id)
                                                    }
                                                    aria-expanded={isExpanded}
                                                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-400 hover:text-indigo-300 mt-3"
                                                >
                                                    {isExpanded
                                                        ? "Show less"
                                                        : "Read more"}

                                                    {isExpanded ? (
                                                        <ChevronUp size={14} />
                                                    ) : (
                                                        <ChevronDown size={14} />
                                                    )}
                                                </button>
                                            )}

                                        </div>
                                    )}

                                    {/* Card Footer */}
                                    <div className="flex items-center justify-between gap-2 mt-5 pt-4 border-t border-slate-800">

                                        <div className="flex items-center gap-1.5 text-xs text-slate-500">

                                            <Clock size={13} />

                                            {new Date(
                                                memory.createdAt
                                            ).toLocaleDateString("en-IN", {
                                                day: "numeric",
                                                month: "short",
                                                year: "numeric",
                                            })}

                                        </div>

                                        <span className="text-xs text-slate-600">
                                            {memoryText.trim()
                                                ? memoryText
                                                    .trim()
                                                    .split(/\s+/).length
                                                : 0}{" "}
                                            words
                                        </span>

                                    </div>

                                </article>
                            );
                        })}

                    </div>
                )}

                {/* Page Footer */}
                {!loading && memories.length > 0 && (
                    <footer className="flex items-center justify-center gap-2 text-xs text-slate-600 py-10">
                        <Layers size={14} />
                        Recall_it — Your second brain.
                    </footer>
                )}

            </main>
        </div>
    );
}

export default Memories;
