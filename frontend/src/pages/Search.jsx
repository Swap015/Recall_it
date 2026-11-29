
import { useState } from "react";
import { Search as SearchIcon, FileText, Loader2 } from "lucide-react";
import api from "../services/api";

const Search = () => {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);
    const [error, setError] = useState("");

    const handleSearch = async (e) => {
        e.preventDefault();

        if (!query.trim()) return;

        try {
            setLoading(true);
            setError("");
            setSearched(false);
            setResults([]);

            const response = await api.get("/documents/search", {
                params: {
                    q: query.trim(),
                    limit: 10,
                },
            });

            setResults(response.data.results);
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

    return (
        <div className="min-h-screen bg-slate-950 p-6 text-white md:p-8">

            {/* Header */}
            <div className="mb-8">
                <h1 className="text-2xl font-bold">
                    Semantic Search
                </h1>

                <p className="mt-2 text-sm text-slate-400">
                    Search your knowledge using natural language.
                </p>
            </div>

            {/* Search form */}
            <form
                onSubmit={handleSearch}
                className="mb-8 flex flex-col gap-3 sm:flex-row"
            >
                <div className="flex flex-1 items-center gap-3 rounded-xl border border-slate-700 bg-slate-900 px-4">
                    <SearchIcon
                        size={20}
                        className="text-slate-400"
                    />

                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="e.g. How does JavaScript handle asynchronous operations?"
                        className="w-full bg-transparent py-4 text-sm text-white outline-none placeholder:text-slate-500"
                    />
                </div>

                <button
                    type="submit"
                    disabled={loading || !query.trim()}
                    className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-medium hover:bg-indigo-500 disabled:opacity-50"
                >
                    {loading ? (
                        <>
                            <Loader2 size={17} className="animate-spin" />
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

            {/* Error */}
            {error && (
                <div className="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
                    {error}
                </div>
            )}

            {/* Loading */}
            {loading && (
                <div className="flex flex-col items-center py-16 text-slate-400">
                    <Loader2 size={30} className="mb-3 animate-spin text-indigo-400" />
                    <p className="text-sm">Finding relevant knowledge...</p>
                </div>
            )}

            {/* Results */}
            {!loading && searched && (
                <div>
                    <div className="mb-5 flex items-center justify-between">
                        <h2 className="font-semibold">
                            Search Results
                        </h2>

                        <span className="text-sm text-slate-400">
                            {results.length} results found
                        </span>
                    </div>

                    {results.length === 0 ? (
                        <div className="rounded-xl border border-slate-800 bg-slate-900 p-10 text-center">
                            <SearchIcon
                                size={32}
                                className="mx-auto mb-3 text-slate-500"
                            />

                            <p className="font-medium">
                                No relevant results found
                            </p>

                            <p className="mt-2 text-sm text-slate-400">
                                Try asking your question differently.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {results.map((result, index) => (
                                <div
                                    key={`${result.documentId}-${result.chunkIndex}`}
                                    className="rounded-xl border border-slate-800 bg-slate-900 p-5 transition hover:border-indigo-500/40"
                                >
                                    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex items-center gap-2">
                                            <FileText
                                                size={18}
                                                className="text-indigo-400"
                                            />

                                            <span className="text-sm font-medium">
                                                {result.documentTitle}
                                            </span>
                                        </div>

                                        <span className="rounded-full bg-indigo-500/10 px-3 py-1 text-xs text-indigo-400">
                                            Match {(result.score * 100).toFixed(1)}%
                                        </span>
                                    </div>

                                    <p className="whitespace-pre-wrap text-sm leading-7 text-slate-300">
                                        {result.text}
                                    </p>

                                    <div className="mt-4 flex flex-wrap gap-3 border-t border-slate-800 pt-3 text-xs text-slate-400">
                                        <span>
                                            Page {result.pageNumber}
                                        </span>

                                        <span>
                                            Chunk {result.chunkIndex + 1}
                                        </span>

                                        <span>
                                            {result.originalFileName}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Initial state */}
            {!loading && !searched && !error && (
                <div className="py-16 text-center">
                    <SearchIcon
                        size={40}
                        className="mx-auto mb-4 text-slate-600"
                    />

                    <h2 className="font-medium text-slate-300">
                        Search your personal knowledge
                    </h2>

                    <p className="mt-2 text-sm text-slate-500">
                        Ask a question about something you've saved in your PDFs.
                    </p>
                </div>
            )}
        </div>
    );
};

export default Search;
