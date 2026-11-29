
import { useEffect, useState } from "react";
import {
    ArrowLeft,
    FileText,
    Clock,
    Search, Pencil, X,
    Trash2
} from "lucide-react";
import { useNavigate } from "react-router";
import api from "../services/api";

function Memories() {
    const navigate = useNavigate();

    const [memories, setMemories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [search, setSearch] = useState("");
    const [deletingId, setDeletingId] = useState(null);
    const [editingId, setEditingId] = useState(null);
    const [editForm, setEditForm] = useState({
        text: "",
        topic: "",
    });

    const [saving, setSaving] = useState(false);

    const [topicFilter, setTopicFilter] = useState("all");
    const [sourceFilter, setSourceFilter] = useState("all");


    // Get unique topics from memories
    const topics = [
        ...new Map(
            memories.map((memory) => {
                const topic = (memory.topic || "General").trim();

                return [topic.toLowerCase(), topic];
            })
        ).values()
    ];

    // Get unique source types from memories
    const sourceTypes = [
        ...new Set(memories.map((memory) => memory.sourceType))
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
                console.error("Fetch memories error:", error);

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
            "Are you sure you want to delete this memory?"
        );

        if (!confirmDelete) return;

        try {
            setDeletingId(memoryId);

            await api.delete(`/memories/${memoryId}`);

            // Remove deleted memory from frontend state
            setMemories((prevMemories) =>
                prevMemories.filter(
                    (memory) => memory._id !== memoryId
                )
            );

        } catch (error) {
            console.error("Delete memory error:", error);

            setError(
                error.response?.data?.message ||
                "Failed to delete memory."
            );
        } finally {
            setDeletingId(null);
        }
    };


    // Start editing a memory
    const handleEdit = (memory) => {
        setEditingId(memory._id);

        setEditForm({
            text: memory.text,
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

    // Save updated memory
    const handleUpdate = async (memoryId) => {
        if (!editForm.text.trim()) {
            setError("Memory text cannot be empty.");
            return;
        }

        try {
            setSaving(true);
            setError("");

            const response = await api.patch(`/memories/${memoryId}`, {
                text: editForm.text,
                topic: editForm.topic,
            });

            // Update the memory in frontend state
            setMemories((prevMemories) =>
                prevMemories.map((memory) =>
                    memory._id === memoryId
                        ? response.data.data
                        : memory
                )
            );

            handleCancelEdit();

        } catch (error) {
            console.error("Update memory error:", error);

            setError(
                error.response?.data?.message ||
                "Failed to update memory."
            );

        } finally {
            setSaving(false);
        }
    };

    // Search memories
    const filteredMemories = memories.filter((memory) => {
        const searchText = search.toLowerCase();

        const matchesSearch =
            memory.text?.toLowerCase().includes(searchText) ||
            memory.topic?.toLowerCase().includes(searchText);

        const matchesTopic =
            topicFilter === "all" ||
            (memory.topic || "General").trim().toLowerCase() ===
            topicFilter.trim().toLowerCase();

        const matchesSource =
            sourceFilter === "all" ||
            memory.sourceType === sourceFilter;

        return matchesSearch && matchesTopic && matchesSource;
    });

    return (
        <div className="min-h-screen bg-slate-950 text-white p-6 md:p-10">

            <div className="max-w-6xl mx-auto">

                {/* Header */}
                <button
                    onClick={() => navigate("/dashboard")}
                    className="flex items-center gap-2 text-slate-400 hover:text-white mb-8 transition"
                >
                    <ArrowLeft size={18} />
                    Back to Dashboard
                </button>

                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5 mb-8">

                    <div>
                        <h1 className="text-3xl font-bold">
                            My Memories
                        </h1>

                        <p className="text-slate-400 mt-2">
                            Everything you've saved in RecallIt.
                        </p>
                    </div>

                    <div className="text-sm text-slate-400">
                        {memories.length} memories saved
                    </div>

                </div>

                {/* Search */}
                <div className="relative mb-8">

                    <Search
                        size={18}
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                    />

                    <input
                        type="text"
                        placeholder="Search memories by text or topic..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl py-3 pl-12 pr-4 outline-none focus:border-indigo-500"
                    />

                </div>

                {/* Memory Filters */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">

                    {/* Topic Filter */}
                    <div>
                        <label className="block text-sm text-slate-400 mb-2">
                            Filter by Topic
                        </label>

                        <select
                            value={topicFilter}
                            onChange={(e) => setTopicFilter(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white outline-none focus:border-indigo-500"
                        >
                            <option value="all">All Topics</option>

                            {topics.map((topic) => (
                                <option key={topic} value={topic}>
                                    {topic}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Source Filter */}
                    <div>
                        <label className="block text-sm text-slate-400 mb-2">
                            Filter by Source
                        </label>

                        <select
                            value={sourceFilter}
                            onChange={(e) => setSourceFilter(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-white outline-none focus:border-indigo-500"
                        >
                            <option value="all">All Sources</option>

                            {sourceTypes.map((source) => (
                                <option key={source} value={source}>
                                    {source}
                                </option>
                            ))}
                        </select>
                    </div>

                </div>

                {/* Error */}
                {error && (
                    <p className="text-red-400 mb-5">
                        {error}
                    </p>
                )}

                {/* Loading */}
                {loading && (
                    <p className="text-slate-400 text-center py-12">
                        Loading your memories...
                    </p>
                )}

                {/* Empty */}
                {!loading && filteredMemories.length === 0 && (
                    <div className="text-center py-16 bg-slate-900 rounded-2xl border border-slate-800">

                        <FileText
                            size={35}
                            className="mx-auto text-slate-500 mb-4"
                        />

                        <h2 className="text-xl font-semibold">
                            {memories.length === 0
                                ? "Start saving your knowledge to RecallIt."
                                : "Try changing your search or filters."}
                        </h2>

                        <p className="text-slate-400 mt-2">
                            {search
                                ? "Try searching with another word or topic."
                                : "Start saving your knowledge to RecallIt."}
                        </p>

                    </div>
                )}

                {/* Memories List */}
                {!loading && filteredMemories.length > 0 && (

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

                        {filteredMemories.map((memory) => (

                            <div
                                key={memory._id}
                                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 hover:border-indigo-500/50 transition"
                            >

                                <div className="flex items-center justify-between mb-4">

                                    <span className="text-xs bg-indigo-500/10 text-indigo-400 px-3 py-1 rounded-full">
                                        {memory.topic || "General"}
                                    </span>

                                    <div className="flex items-center gap-3">

                                        <span className="text-xs text-slate-500 capitalize">
                                            {memory.sourceType}
                                        </span>

                                        {/* Edit button */}
                                        <button
                                            onClick={() => handleEdit(memory)}
                                            disabled={saving || deletingId === memory._id}
                                            title="Edit memory"
                                            className="text-slate-500 hover:text-indigo-400 disabled:opacity-50 transition"
                                        >
                                            <Pencil size={17} />
                                        </button>

                                        {/* Delete button */}
                                        <button
                                            onClick={() => handleDelete(memory._id)}
                                            disabled={deletingId === memory._id || saving}
                                            title="Delete memory"
                                            className="text-slate-500 hover:text-red-400 disabled:opacity-50 transition"
                                        >
                                            <Trash2 size={17} />
                                        </button>

                                    </div>

                                </div>

                                {editingId === memory._id ? (

                                    <div className="space-y-4">

                                        {/* Edit text */}
                                        <textarea
                                            value={editForm.text}
                                            onChange={(e) =>
                                                setEditForm({
                                                    ...editForm,
                                                    text: e.target.value,
                                                })
                                            }
                                            rows={5}
                                            className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-sm text-white outline-none focus:border-indigo-500 resize-y"
                                        />

                                        {/* Edit topic */}
                                        <input
                                            type="text"
                                            value={editForm.topic}
                                            onChange={(e) =>
                                                setEditForm({
                                                    ...editForm,
                                                    topic: e.target.value,
                                                })
                                            }
                                            placeholder="Enter topic"
                                            className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3 text-sm text-white outline-none focus:border-indigo-500"
                                        />

                                        {/* Action buttons */}
                                        <div className="flex justify-end gap-3">

                                            <button
                                                onClick={handleCancelEdit}
                                                disabled={saving}
                                                className="flex items-center gap-2 px-4 py-2 text-sm text-slate-400 hover:text-white transition"
                                            >
                                                <X size={16} />
                                                Cancel
                                            </button>

                                            <button
                                                onClick={() => handleUpdate(memory._id)}
                                                disabled={saving}
                                                className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2 rounded-lg text-sm font-medium transition"
                                            >
                                                {saving ? "Saving..." : "Save Changes"}
                                            </button>

                                        </div>

                                    </div>

                                ) : (

                                    <p className="text-slate-200 leading-relaxed whitespace-pre-wrap">
                                        {memory.text}
                                    </p>

                                )}

                                <div className="flex items-center gap-2 text-xs text-slate-500 mt-5 pt-4 border-t border-slate-800">
                                    <Clock size={14} />

                                    {new Date(memory.createdAt).toLocaleDateString()}
                                </div>

                                {deletingId === memory._id && (
                                    <p className="text-xs text-red-400 mt-3">
                                        Deleting memory...
                                    </p>
                                )}

                            </div>

                        ))}

                    </div>

                )}

            </div>
        </div>
    );
}

export default Memories;
