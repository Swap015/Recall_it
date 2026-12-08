
import { useEffect, useRef, useState } from "react";
import {
    FileText,
    Upload,
    Trash2,
    X,
    Loader2,
    RefreshCw,
    Search,
    Layers,
    CheckCircle,
    AlertCircle,
    LayoutGrid,
    List,
    ArrowUpRight,
    Database,
    HardDrive,
    BookOpen,
    Clock,
    File,
    Plus,
    ArrowLeft,
} from "lucide-react";

import api from "../services/api";
import { useNavigate } from "react-router";

const formatFileSize = (bytes) => {
    if (bytes == null) return "—";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const getStatusConfig = (status) => {
    switch (status) {
        case "completed":
            return {
                label: "Processed",
                icon: CheckCircle,
                style: "text-emerald-400 bg-emerald-500/10 border-emerald-500/15",
            };

        case "failed":
            return {
                label: "Failed",
                icon: AlertCircle,
                style: "text-red-400 bg-red-500/10 border-red-500/15",
            };

        default:
            return {
                label: status || "Pending",
                icon: Clock,
                style: "text-amber-400 bg-amber-500/10 border-amber-500/15",
            };
    }
};

const Documents = () => {
    const fileInputRef = useRef(null);
    const viewRequestRef = useRef(0);
    const navigate = useNavigate();
    const [documents, setDocuments] = useState([]);
    const [selectedDocument, setSelectedDocument] = useState(null);

    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [isDragging, setIsDragging] = useState(false);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [view, setView] = useState("grid");

    const [deletingId, setDeletingId] = useState(null);
    const [viewingId, setViewingId] = useState(null);
    const [chunkSearch, setChunkSearch] = useState("");

    // Fetch documents
    const fetchDocuments = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await api.get("/documents");

            const documents = response.data?.documents;

            if (!Array.isArray(documents)) {
                throw new Error("Invalid documents response");
            }

            setDocuments(documents);
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Failed to fetch documents."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDocuments();
    }, []);

    // Validate selected PDF
    const handleFileSelect = (selectedFile) => {
        if (!selectedFile || uploading) return;

        setError("");
        setSuccess("");

        const isPDF =
            selectedFile.type === "application/pdf" ||
            selectedFile.name.toLowerCase().endsWith(".pdf");

        if (!isPDF) {
            setError("Please select a valid PDF document.");
            return;
        }

        if (selectedFile.size > 10 * 1024 * 1024) {
            setError("PDF file size must not exceed 10 MB.");
            return;
        }

        setFile(selectedFile);
    };

    // Remove selected file
    const clearFile = () => {
        setFile(null);

        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    // Drag and drop
    const handleDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);

        if (uploading) return;

        handleFileSelect(e.dataTransfer.files?.[0]);
    };

    // Upload PDF
    const handleUpload = async (e) => {
        e.preventDefault();

        if (!file || uploading) return;

        const formData = new FormData();
        formData.append("pdf", file);

        try {
            setUploading(true);
            setUploadProgress(0);
            setError("");
            setSuccess("");

            const response = await api.post(
                "/documents/upload",
                formData,
                {
                    onUploadProgress: (event) => {
                        if (event.total) {
                            setUploadProgress(
                                Math.round(
                                    (event.loaded * 100) / event.total
                                )
                            );
                        }
                    },
                }
            );

            setSuccess(
                response.data.message ||
                "Document uploaded successfully."
            );

            clearFile();

            await fetchDocuments();
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "PDF upload failed."
            );
        } finally {
            setUploading(false);
            setUploadProgress(0);
        }
    };

    // View document details
    const handleView = async (documentId) => {
        const requestId = ++viewRequestRef.current;

        try {
            setViewingId(documentId);
            setError("");
            setChunkSearch("");

            const response = await api.get(
                `/documents/${documentId}`
            );
            if (!response.data?.document ||
                !Array.isArray(response.data?.chunks)) {
                throw new Error("Invalid document details");
            }

            if (requestId === viewRequestRef.current) {
                setSelectedDocument(response.data);
            }
        } catch (error) {
            if (requestId === viewRequestRef.current) {
                setError(
                    error.response?.data?.message ||
                    "Failed to fetch document details."
                );
            }
        } finally {
            if (requestId === viewRequestRef.current) {
                setViewingId(null);
            }
        }
    };

    // Close document reader
    const closeReader = () => {
        viewRequestRef.current += 1;
        setSelectedDocument(null);
        setViewingId(null);
        setChunkSearch("");
    };

    // Close reader with Escape
    useEffect(() => {
        if (!selectedDocument) return;

        const handleKeyDown = (e) => {
            if (e.key === "Escape") {
                closeReader();
            }
        };

        const previousOverflow = document.body.style.overflow;

        document.body.style.overflow = "hidden";

        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [selectedDocument]);

    // Delete document
    const handleDelete = async (documentId) => {
        const confirmed = window.confirm(
            "Delete this document and its extracted knowledge? This action cannot be undone."
        );

        if (!confirmed) return;

        try {
            setDeletingId(documentId);
            setError("");
            setSuccess("");

            await api.delete(`/documents/${documentId}`);

            setDocuments((prev) =>
                prev.filter((doc) => doc._id !== documentId)
            );

            if (
                selectedDocument?.document?._id === documentId ||
                viewingId === documentId
            ) {
                closeReader();
            }

            setSuccess("Document deleted successfully.");
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Failed to delete document."
            );
        } finally {
            setDeletingId(null);
        }
    };

    // Document statistics
    const completedDocuments = documents.filter(
        (doc) => doc.status === "completed"
    ).length;

    const totalPages = documents.reduce(
        (total, doc) => total + (Number(doc.totalPages) || 0),
        0
    );

    const totalStorage = documents.reduce(
        (total, doc) => total + (Number(doc.fileSize) || 0),
        0
    );

    const stats = [
        {
            label: "Total documents",
            value: documents.length,
            icon: Layers,
            style: "bg-indigo-500/10 text-indigo-400",
        },
        {
            label: "Processed",
            value: completedDocuments,
            icon: CheckCircle,
            style: "bg-emerald-500/10 text-emerald-400",
        },
        {
            label: "Total pages",
            value: totalPages,
            icon: BookOpen,
            style: "bg-violet-500/10 text-violet-400",
        },
        {
            label: "Storage used",
            value: formatFileSize(totalStorage),
            icon: HardDrive,
            style: "bg-amber-500/10 text-amber-400",
        },
    ];

    // Search and filter documents
    const filteredDocuments = documents.filter((doc) => {
        const query = search.trim().toLowerCase();

        const matchesSearch =
            (doc.title || "").toLowerCase().includes(query) ||
            (doc.originalFileName || "")
                .toLowerCase()
                .includes(query);

        const matchesStatus =
            statusFilter === "all" ||
            doc.status === statusFilter;

        return matchesSearch && matchesStatus;
    });

    const statusOptions = [
        ...new Set(documents.map((doc) => doc.status).filter(Boolean)),
    ];

    const hasFilters =
        search.trim() !== "" || statusFilter !== "all";

    const resetFilters = () => {
        setSearch("");
        setStatusFilter("all");
    };

    // Search extracted chunks
    const filteredChunks = (selectedDocument?.chunks || []).filter(
        (chunk) => {
            const query = chunkSearch.trim().toLowerCase();

            return (
                (chunk.text || "").toLowerCase().includes(query) ||
                `page ${chunk.pageNumber}`.includes(query)
            );
        }
    );

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100">

            <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8 md:py-10">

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
                            My Documents
                        </span>
                    </div>
                </nav>

                {/* Page Header */}
                <section className="relative mb-7 overflow-hidden py-4">

                    <div className="relative flex items-center justify-between gap-5">

                        <div>
                            <div className="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-indigo-400">
                                <Layers size={14} />
                                Knowledge library
                            </div>

                            <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
                                My Documents
                            </h1>

                            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-400 md:text-base">
                                Turn your documents into searchable
                                knowledge. Upload, organize and explore
                                your personal information library.
                            </p>
                        </div>

                        <div className="hidden h-24 w-24 shrink-0 items-center justify-center rounded-3xl border border-indigo-500/20 bg-indigo-500/10 text-indigo-400 md:flex">
                            <FileText size={42} strokeWidth={1.4} />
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

                                <div className="min-w-0">
                                    <p className="mb-1 text-xs text-slate-400">
                                        {stat.label}
                                    </p>

                                    <p className="text-lg font-semibold tracking-tight tabular-nums sm:text-2xl">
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
                            aria-label="Dismiss message"
                        >
                            <X size={17} />
                        </button>
                    </div>
                )}

                {/* Upload Workspace */}
                <section className="mb-10 grid gap-4 lg:grid-cols-3">

                    {/* Upload Panel */}
                    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 sm:p-6 lg:col-span-2">

                        <div className="mb-5 flex items-center gap-3">

                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400">
                                <Upload size={21} />
                            </div>

                            <div>
                                <h2 className="font-semibold">
                                    Import document
                                </h2>

                                <p className="mt-1 text-xs text-slate-500">
                                    Add new knowledge to Recall_it.
                                </p>
                            </div>

                        </div>

                        <form onSubmit={handleUpload}>

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".pdf,application/pdf"
                                className="hidden"
                                disabled={uploading}
                                onChange={(e) => {
                                    handleFileSelect(e.target.files?.[0]);
                                    e.target.value = "";
                                }}
                            />

                            {!file ? (
                                <button
                                    type="button"
                                    disabled={uploading}
                                    onClick={() => fileInputRef.current?.click()}
                                    onDragOver={(e) => {
                                        e.preventDefault();
                                        setIsDragging(true);
                                    }}
                                    onDragLeave={() => setIsDragging(false)}
                                    onDrop={handleDrop}
                                    className={`flex min-h-52 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-8 text-center transition ${isDragging
                                        ? "border-indigo-500 bg-indigo-500/10"
                                        : "border-slate-700 bg-slate-950/50 hover:border-indigo-500/60 hover:bg-indigo-500/5"
                                        }`}
                                >

                                    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-700 bg-slate-900 text-indigo-400">
                                        <Upload size={25} strokeWidth={1.6} />
                                    </div>

                                    <p className="text-sm font-medium">
                                        Drag and drop your PDF here
                                    </p>

                                    <p className="mt-2 text-xs text-slate-500">
                                        or{" "}
                                        <span className="font-medium text-indigo-400">
                                            browse files
                                        </span>{" "}
                                        from your device
                                    </p>

                                    <div className="mt-5 flex items-center gap-2 text-xs text-slate-500">
                                        <span className="rounded border border-slate-700 bg-slate-900 px-2 py-1">
                                            PDF
                                        </span>

                                        <span>Maximum 10 MB</span>
                                    </div>

                                </button>
                            ) : (
                                <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-5">

                                    <div className="flex items-center gap-4">

                                        <div className="flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-lg border border-red-500/15 bg-red-500/10 text-red-400">
                                            <FileText size={22} />

                                            <span className="mt-1 text-[9px] font-bold">
                                                PDF
                                            </span>
                                        </div>

                                        <div className="min-w-0 flex-1">

                                            <p className="truncate text-sm font-medium">
                                                {file.name}
                                            </p>

                                            <p className="mt-1 text-xs text-slate-500">
                                                {formatFileSize(file.size)}
                                            </p>

                                            {!uploading && (
                                                <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-400">
                                                    <CheckCircle size={12} />
                                                    Ready to upload
                                                </p>
                                            )}

                                        </div>

                                        {!uploading && (
                                            <button
                                                type="button"
                                                onClick={clearFile}
                                                aria-label="Remove selected file"
                                                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-800 hover:text-white"
                                            >
                                                <X size={18} />
                                            </button>
                                        )}

                                    </div>

                                    {/* Upload Progress */}
                                    {uploading && (
                                        <div className="mt-5">

                                            <div className="mb-3 flex items-center justify-between text-xs">

                                                <span className="flex items-center gap-2 text-indigo-400">
                                                    <Loader2
                                                        size={14}
                                                        className="animate-spin"
                                                    />

                                                    {uploadProgress < 100
                                                        ? "Uploading document..."
                                                        : "Processing document..."}
                                                </span>

                                                <span className="tabular-nums text-slate-400">
                                                    {uploadProgress}%
                                                </span>

                                            </div>

                                            <div
                                                role="progressbar"
                                                aria-label="Upload progress"
                                                aria-valuenow={uploadProgress}
                                                aria-valuemin={0}
                                                aria-valuemax={100}
                                                className="h-1.5 overflow-hidden rounded-full bg-slate-800"
                                            >
                                                <div
                                                    className={`h-full rounded-full bg-indigo-500 transition-all duration-300 ${uploadProgress === 100
                                                        ? "animate-pulse"
                                                        : ""
                                                        }`}
                                                    style={{
                                                        width: `${uploadProgress}%`,
                                                    }}
                                                />
                                            </div>

                                            <p className="mt-3 text-xs leading-relaxed text-slate-500">
                                                {uploadProgress === 100
                                                    ? "Waiting for the server to finish processing your PDF."
                                                    : "Your PDF is being transferred securely to the server."}
                                            </p>

                                        </div>
                                    )}

                                </div>
                            )}

                            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">

                                <p className="flex items-center gap-2 text-xs text-slate-500">
                                    <Database size={14} />
                                    Add to your knowledge base
                                </p>

                                <button
                                    type="submit"
                                    disabled={!file || uploading}
                                    className="flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    {uploading ? (
                                        <Loader2
                                            size={16}
                                            className="animate-spin"
                                        />
                                    ) : (
                                        <Plus size={17} />
                                    )}

                                    {uploading
                                        ? "Processing..."
                                        : "Import PDF"}
                                </button>

                            </div>

                        </form>
                    </div>

                    {/* Knowledge Pipeline */}
                    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">

                        <div className="mb-6">
                            <h3 className="text-sm font-semibold">
                                How it works
                            </h3>

                            <p className="mt-1 text-xs text-slate-500">
                                From documents to knowledge.
                            </p>
                        </div>

                        <div className="space-y-5">

                            {[
                                {
                                    icon: Upload,
                                    title: "Upload",
                                    description: "Import your PDF document.",
                                },
                                {
                                    icon: FileText,
                                    title: "Extract",
                                    description: "Read and split document content.",
                                },
                                {
                                    icon: Layers,
                                    title: "Generate embeddings",
                                    description: "Convert text into searchable vectors.",
                                },
                                {
                                    icon: Database,
                                    title: "Knowledge base",
                                    description: "Make content available for AI retrieval.",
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

                {/* Document Library Header */}
                <section>

                    <div className="mb-5 flex flex-wrap items-center justify-between gap-4">

                        <div>
                            <h2 className="text-lg font-semibold">
                                Document library
                            </h2>

                            <p className="mt-1 text-sm text-slate-500">
                                Browse and manage your imported PDFs.
                            </p>
                        </div>

                        <div className="flex items-center gap-2">

                            {/* Refresh */}
                            <button
                                onClick={fetchDocuments}
                                disabled={loading || uploading || deletingId !== null}
                                title="Refresh documents"
                                aria-label="Refresh documents"
                                className="rounded-lg border border-slate-800 bg-slate-900 p-2.5 text-slate-400 transition hover:text-white disabled:opacity-50"
                            >
                                <RefreshCw
                                    size={17}
                                    className={loading ? "animate-spin" : ""}
                                />
                            </button>

                            {/* Layout Switch */}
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
                    <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-3 sm:flex-row">

                        <div className="relative flex-1">

                            <Search
                                size={18}
                                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                            />

                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search documents..."
                                aria-label="Search documents"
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

                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            aria-label="Filter by status"
                            className="h-11 cursor-pointer rounded-lg border border-slate-800 bg-slate-950 px-4 text-sm text-slate-300 outline-none focus:border-indigo-500 sm:w-44"
                        >
                            <option value="all">All statuses</option>

                            {statusOptions.map((status) => (
                                <option key={status} value={status}>
                                    {getStatusConfig(status).label}
                                </option>
                            ))}
                        </select>

                    </div>

                    {/* Results Count */}
                    <div className="flex items-center justify-between py-5">

                        <p className="text-xs text-slate-500">
                            {loading
                                ? "Loading documents..."
                                : `Showing ${filteredDocuments.length} of ${documents.length} documents`}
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

                    {/* Loading Skeleton */}
                    {loading && (
                        <div className={`grid gap-4 ${view === "grid"
                            ? "md:grid-cols-2 xl:grid-cols-3"
                            : "grid-cols-1"
                            }`}>

                            {Array.from({ length: 6 }).map((_, index) => (
                                <div
                                    key={index}
                                    className="animate-pulse rounded-xl border border-slate-800 bg-slate-900/60 p-5"
                                >
                                    <div className="mb-5 flex justify-between">
                                        <div className="h-12 w-12 rounded-xl bg-slate-800" />
                                        <div className="h-6 w-20 rounded-full bg-slate-800" />
                                    </div>

                                    <div className="mb-3 h-4 w-3/4 rounded bg-slate-800" />
                                    <div className="h-3 w-1/2 rounded bg-slate-800" />

                                    <div className="my-5 h-10 rounded-lg bg-slate-800/60" />

                                    <div className="h-9 rounded-lg bg-slate-800" />
                                </div>
                            ))}

                        </div>
                    )}

                    {/* Empty State */}
                    {!loading && !error && filteredDocuments.length === 0 && (
                        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 px-6 py-20 text-center">

                            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-slate-800 bg-slate-900 text-slate-500">
                                {hasFilters ? (
                                    <Search size={27} />
                                ) : (
                                    <FileText size={27} />
                                )}
                            </div>

                            <h3 className="text-lg font-semibold">
                                {documents.length === 0
                                    ? "Your document library is empty"
                                    : "No matching documents"}
                            </h3>

                            <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500">
                                {documents.length === 0
                                    ? "Import your first PDF and turn it into searchable knowledge for your AI assistant."
                                    : "Try searching with a different filename or change your filters."}
                            </p>

                            <button
                                onClick={() => {
                                    if (documents.length === 0) {
                                        fileInputRef.current?.click();
                                    } else {
                                        resetFilters();
                                    }
                                }}
                                disabled={uploading}
                                className="mt-6 flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium transition hover:bg-indigo-500 disabled:opacity-50"
                            >
                                {documents.length === 0 ? (
                                    <>
                                        <Plus size={16} />
                                        Import first document
                                    </>
                                ) : (
                                    "Reset filters"
                                )}
                            </button>

                        </div>
                    )}

                    {/* Document Cards */}
                    {!loading && filteredDocuments.length > 0 && (
                        <div className={`grid gap-4 ${view === "grid"
                            ? "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"
                            : "grid-cols-1"
                            }`}>

                            {filteredDocuments.map((doc) => {
                                const status = getStatusConfig(doc.status);
                                const StatusIcon = status.icon;

                                const isDeleting = deletingId === doc._id;
                                const isViewing = viewingId === doc._id;

                                return (
                                    <article
                                        key={doc._id}
                                        className={`group min-w-0 rounded-xl border border-slate-800 bg-slate-900/70 p-5 transition-all duration-200 hover:border-slate-600 hover:bg-slate-900 ${isDeleting ? "opacity-50" : ""
                                            } ${view === "list"
                                                ? "flex flex-col gap-5 lg:flex-row lg:items-center"
                                                : "flex flex-col"
                                            }`}
                                    >

                                        {/* Document Identity */}
                                        <div className="min-w-0 flex-1">

                                            <div className="mb-5 flex items-start justify-between gap-3">

                                                <div className="flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-lg border border-red-500/15 bg-red-500/10 text-red-400">

                                                    <FileText
                                                        size={23}
                                                        strokeWidth={1.6}
                                                    />

                                                    <span className="mt-1 text-[9px] font-bold tracking-wider">
                                                        PDF
                                                    </span>

                                                </div>

                                                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium capitalize ${status.style}`}>

                                                    <StatusIcon size={12} />

                                                    {status.label}

                                                </span>

                                            </div>

                                            <h3
                                                title={doc.title}
                                                className="truncate text-sm font-semibold text-slate-100"
                                            >
                                                {doc.title || doc.originalFileName}
                                            </h3>

                                            <p
                                                title={doc.originalFileName}
                                                className="mt-2 truncate text-xs text-slate-500"
                                            >
                                                {doc.originalFileName}
                                            </p>

                                        </div>

                                        {/* Document Metadata */}
                                        <div className={`grid grid-cols-2 gap-2 rounded-lg border border-slate-800/70 bg-slate-950/50 p-3 ${view === "grid"
                                            ? "my-5"
                                            : "lg:min-w-44"
                                            }`}>

                                            <div className="border-r border-slate-800">

                                                <p className="mb-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                                                    <BookOpen size={12} />
                                                    Pages
                                                </p>

                                                <p className="text-sm font-medium tabular-nums">
                                                    {doc.totalPages ?? "—"}
                                                </p>

                                            </div>

                                            <div className="pl-2">

                                                <p className="mb-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                                                    <HardDrive size={12} />
                                                    Size
                                                </p>

                                                <p className="text-sm font-medium tabular-nums">
                                                    {formatFileSize(doc.fileSize)}
                                                </p>

                                            </div>

                                        </div>

                                        {/* Card Actions */}
                                        <div className={`flex items-center gap-2 ${view === "grid"
                                            ? "mt-auto border-t border-slate-800 pt-4"
                                            : "lg:min-w-44"
                                            }`}>

                                            <button
                                                onClick={() => handleView(doc._id)}
                                                disabled={viewingId !== null || deletingId !== null}
                                                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-indigo-500/15 bg-indigo-500/10 px-3 py-2.5 text-xs font-medium text-indigo-400 transition hover:bg-indigo-500/20 disabled:opacity-50"
                                            >
                                                {isViewing ? (
                                                    <Loader2
                                                        size={15}
                                                        className="animate-spin"
                                                    />
                                                ) : (
                                                    <BookOpen size={15} />
                                                )}

                                                {isViewing
                                                    ? "Opening..."
                                                    : "Explore document"}

                                                {!isViewing && (
                                                    <ArrowUpRight size={13} />
                                                )}

                                            </button>

                                            <button
                                                onClick={() => handleDelete(doc._id)}
                                                disabled={deletingId !== null || viewingId !== null}
                                                title="Delete document"
                                                aria-label="Delete document"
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

                                    </article>
                                );
                            })}

                        </div>
                    )}

                </section>

                {/* Footer */}
                {!loading && documents.length > 0 && (
                    <footer className="flex items-center justify-center gap-2 py-10 text-xs text-slate-600">
                        <Layers size={14} />
                        Recall_it — Your second brain.
                    </footer>
                )}

            </main>

            {/* Document Reader Drawer */}
            {selectedDocument && (
                <div className="fixed inset-0 z-50">

                    {/* Overlay */}
                    <div
                        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                        onClick={closeReader}
                    />

                    {/* Reader Panel */}
                    <aside
                        role="dialog"
                        aria-label="Document reader"
                        className="absolute inset-y-0 right-0 flex w-full max-w-3xl flex-col border-l border-slate-800 bg-slate-950 shadow-2xl"
                    >

                        {/* Reader Header */}
                        <header className="border-b border-slate-800 bg-slate-900/60 p-5 sm:p-6">

                            <div className="flex items-center justify-between gap-4">

                                <div className="flex min-w-0 items-center gap-3">

                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400">
                                        <FileText size={23} />
                                    </div>

                                    <div className="min-w-0">

                                        <p className="mb-1 text-[10px] font-medium uppercase tracking-widest text-indigo-400">
                                            Document explorer
                                        </p>

                                        <h2 className="truncate text-base font-semibold sm:text-lg">
                                            {selectedDocument.document.title}
                                        </h2>

                                    </div>

                                </div>

                                <button
                                    autoFocus
                                    onClick={closeReader}
                                    aria-label="Close document reader"
                                    className="shrink-0 rounded-lg border border-slate-800 p-2.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
                                >
                                    <X size={19} />
                                </button>

                            </div>

                            {/* Reader Statistics */}
                            <div className="mt-6 grid grid-cols-3 gap-3">

                                {[
                                    {
                                        label: "Pages",
                                        value: selectedDocument.document.totalPages ?? "—",
                                    },
                                    {
                                        label: "Extracted chunks",
                                        value: selectedDocument.totalChunks ?? selectedDocument.chunks?.length ?? 0,
                                    },
                                    {
                                        label: "File size",
                                        value: formatFileSize(
                                            selectedDocument.document.fileSize
                                        ),
                                    },
                                ].map((item) => (
                                    <div
                                        key={item.label}
                                        className="rounded-lg border border-slate-800 bg-slate-950/70 p-3"
                                    >
                                        <p className="text-[11px] text-slate-500">
                                            {item.label}
                                        </p>

                                        <p className="mt-1 text-lg font-semibold tabular-nums">
                                            {item.value}
                                        </p>
                                    </div>
                                ))}

                            </div>

                        </header>

                        {/* Reader Search */}
                        <div className="border-b border-slate-800 p-5">

                            <div className="relative">

                                <Search
                                    size={17}
                                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
                                />

                                <input
                                    type="text"
                                    value={chunkSearch}
                                    onChange={(e) => setChunkSearch(e.target.value)}
                                    placeholder="Search extracted content or page number..."
                                    aria-label="Search extracted chunks"
                                    className="h-11 w-full rounded-lg border border-slate-800 bg-slate-900 pl-11 pr-10 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-500"
                                />

                                {chunkSearch && (
                                    <button
                                        onClick={() => setChunkSearch("")}
                                        aria-label="Clear chunk search"
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                                    >
                                        <X size={16} />
                                    </button>
                                )}

                            </div>

                            <div className="mt-4 flex items-center justify-between">

                                <p className="flex items-center gap-2 text-xs text-slate-400">
                                    <Layers size={14} />
                                    Extracted knowledge
                                </p>

                                <p className="text-xs text-slate-500">
                                    {filteredChunks.length} chunks
                                </p>

                            </div>

                        </div>

                        {/* Extracted Chunks */}
                        <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">

                            {filteredChunks.length === 0 ? (
                                <div className="flex flex-col items-center py-16 text-center">

                                    <File
                                        size={30}
                                        className="mb-4 text-slate-600"
                                    />

                                    <h3 className="text-sm font-medium">
                                        {chunkSearch
                                            ? "No matching content"
                                            : "No extracted content available"}
                                    </h3>

                                    <p className="mt-2 text-xs text-slate-500">
                                        {chunkSearch
                                            ? "Try searching for another keyword."
                                            : "This document has no available extracted chunks."}
                                    </p>

                                </div>
                            ) : (
                                filteredChunks.map((chunk, index) => (
                                    <article
                                        key={`${chunk.pageNumber}-${chunk.chunkIndex}-${index}`}
                                        className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60"
                                    >

                                        <div className="flex items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-3">

                                            <div className="flex items-center gap-2">

                                                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-indigo-500/10 text-indigo-400">
                                                    <Layers size={13} />
                                                </div>

                                                <span className="text-xs font-medium text-slate-300">
                                                    Chunk {chunk.chunkIndex + 1}
                                                </span>

                                            </div>

                                            <span className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] text-slate-400">
                                                <BookOpen size={12} />
                                                Page {chunk.pageNumber}
                                            </span>

                                        </div>

                                        <div className="p-4 sm:p-5">

                                            <p className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-300">
                                                {chunk.text}
                                            </p>

                                        </div>

                                    </article>
                                ))
                            )}

                        </div>

                        {/* Reader Footer */}
                        <footer className="flex items-center justify-between gap-3 border-t border-slate-800 bg-slate-900/60 p-4">

                            <p className="flex items-center gap-2 text-xs text-slate-500">
                                <Database size={14} />
                                Recall_it knowledge base
                            </p>

                            <button
                                onClick={closeReader}
                                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800"
                            >
                                Close explorer
                            </button>

                        </footer>

                    </aside>

                </div>
            )}

        </div>
    );
};

export default Documents;
