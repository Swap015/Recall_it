
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router";

import {
  Brain,
  LayoutDashboard,
  Database,
  MessageSquare,
  LogOut,
  Search,
  Plus,
  FileText,
  Clock,
  Sparkles,
  ArrowUpRight,
  ArrowRight,
  Video,
  Menu,
  X,
  RefreshCw,
  Layers,
  Upload,
  ChevronRight,
  Loader2,
  AlertCircle,
  Heart,
} from "lucide-react";

import api from "../services/api";
import AddMemoryModal from "../components/AddMemoryModal";
import { useAuth } from "../context/useAuth";


// ======================================================
// NAVIGATION
// ======================================================

const navigation = [
  {
    name: "Overview",
    icon: LayoutDashboard,
    path: "/dashboard",
  },
  {
    name: "My Memories",
    icon: Database,
    path: "/memories",
  },
  {
    name: "Documents",
    icon: FileText,
    path: "/documents",
  },
  {
    name: "YouTube Library",
    icon: Video,
    path: "/youtube",
  },
  {
    name: "AI Assistant",
    icon: MessageSquare,
    path: "/chat",
  },
  {
    name: "Semantic Search",
    icon: Search,
    path: "/search",
  },
];


// ======================================================
// API CONFIGURATION
// ======================================================

const resources = [
  {
    key: "memories",
    endpoint: "/memories",
    responseKey: "data",
    label: "Memories",
  },
  {
    key: "documents",
    endpoint: "/documents",
    responseKey: "documents",
    label: "Documents",
  },
  {
    key: "videos",
    endpoint: "/youtube",
    responseKey: "videos",
    label: "YouTube videos",
  },
  {
    key: "conversations",
    endpoint: "/conversations",
    responseKey: "conversations",
    label: "Conversations",
  },
];


// ======================================================
// HELPER FUNCTIONS
// ======================================================

const formatDate = (date) => {
  if (!date) return "Unknown date";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Unknown date";
  }

  return parsedDate.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};


// ======================================================
// REUSABLE STAT CARD
// ======================================================

function StatCard({
  icon: Icon,
  label,
  value,
  description,
  color,
  background,
  loading,
  onClick,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full rounded-2xl border border-white/[0.07] bg-[#101522] p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:border-indigo-500/40 hover:bg-[#151b2c] hover:shadow-xl hover:shadow-indigo-950/20"
    >
      <div className="flex items-center justify-between">

        <div
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${background}`}
        >
          <Icon size={21} className={color} />
        </div>

        <ArrowUpRight
          size={17}
          className="text-slate-600 transition group-hover:text-indigo-400"
        />

      </div>

      <div className="mt-5">
        {loading ? (
          <div className="h-9 w-14 animate-pulse rounded-lg bg-slate-800" />
        ) : (
          <h3 className="text-3xl font-semibold tracking-tight text-white">
            {value ?? "—"}
          </h3>
        )}

        <p className="mt-2 text-sm font-medium text-slate-200">
          {label}
        </p>

        <p className="mt-1 text-xs text-slate-500">
          {description}
        </p>
      </div>

    </button>
  );
}


// ======================================================
// QUICK ACTION CARD
// ======================================================

function QuickAction({
  icon: Icon,
  title,
  description,
  color,
  background,
  onClick,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-4 rounded-2xl border border-white/[0.07] bg-[#101522] p-4 text-left transition hover:border-indigo-500/40 hover:bg-[#151b2c]"
    >
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${background}`}
      >
        <Icon size={20} className={color} />
      </div>

      <div className="min-w-0 flex-1">
        <h4 className="text-sm font-medium text-white">
          {title}
        </h4>

        <p className="mt-1 text-xs leading-5 text-slate-500">
          {description}
        </p>
      </div>

      <ChevronRight
        size={17}
        className="shrink-0 text-slate-600 transition group-hover:translate-x-1 group-hover:text-indigo-400"
      />

    </button>
  );
}


// ======================================================
// MAIN DASHBOARD
// ======================================================

function Dashboard() {

  const { user, logout } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const [data, setData] = useState({
    memories: [],
    documents: [],
    videos: [],
    conversations: [],
  });

  const [loading, setLoading] = useState(true);
  const [failedResources, setFailedResources] = useState([]);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isAddMemoryOpen, setIsAddMemoryOpen] = useState(false);

  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const [activityFilter, setActivityFilter] = useState("all");
  const [showAllActivity, setShowAllActivity] = useState(false);


  // ==================================================
  // FETCH DASHBOARD DATA
  // ==================================================

  const activeLoad = useRef(null);

  const fetchDashboard = useCallback(async () => {
    // A retry or saved memory can start a new load before the previous one finishes.
    activeLoad.current?.abort();
    const controller = new AbortController();
    activeLoad.current = controller;
    const { signal } = controller;

    setLoading(true);
    setFailedResources([]);

    try {
      const responses = await Promise.allSettled(
        resources.map((resource) =>
          api.get(resource.endpoint, { signal, timeout: 12000 })
        )
      );

      if (signal.aborted) return;

      const updatedData = {};
      const failures = [];

      responses.forEach((response, index) => {

        const resource = resources[index];

        if (response.status === "fulfilled") {

          const payload = response.value.data;

          const items =
            payload?.[resource.responseKey] ??
            payload?.data ??
            payload;

          if (Array.isArray(items)) {
            updatedData[resource.key] = items;
          } else {
            failures.push(resource.key);
          }

        } else {
          failures.push(resource.key);
        }
      });

      setData((previous) => ({
        ...previous,
        ...updatedData,
      }));

      setFailedResources(failures);

    } catch {

      if (!signal.aborted) {
        setFailedResources(
          resources.map((resource) => resource.key)
        );
      }

    } finally {
      if (!signal.aborted) {
        setLoading(false);
      }
    }

  }, []);


  useEffect(() => {
    void fetchDashboard();
    return () => activeLoad.current?.abort();
  }, [fetchDashboard]);


  // ==================================================
  // NAVIGATION AND ACTIONS
  // ==================================================

  const goTo = (path) => {
    setMobileMenuOpen(false);
    navigate(path);
  };

  const openAddMemory = () => {
    setMobileMenuOpen(false);
    setIsAddMemoryOpen(true);
  };

  const handleMemoryCreated = (newMemory) => {

    if (!newMemory?._id) {
      fetchDashboard();
      return;
    }

    setData((previous) => ({
      ...previous,
      memories: [
        newMemory,
        ...previous.memories.filter(
          (memory) => memory._id !== newMemory._id
        ),
      ],
    }));
  };

  const handleLogout = async () => {

    if (loggingOut) return;

    try {
      setLoggingOut(true);
      setLogoutError("");

      await logout();

      navigate("/login", { replace: true });

    } catch {
      setLogoutError("Unable to sign out. Please try again.");

    } finally {
      setLoggingOut(false);
    }
  };


  // ==================================================
  // CALCULATE REAL STATISTICS
  // ==================================================

  const { memories, documents, videos, conversations } = data;

  const topicMap = new Map();

  memories.forEach((memory) => {

    const topic = memory.topic?.trim() || "General";
    const key = topic.toLowerCase();

    if (topicMap.has(key)) {
      topicMap.get(key).count += 1;
    } else {
      topicMap.set(key, {
        name: topic,
        count: 1,
      });
    }

  });

  const topics = Array.from(topicMap.values())
    .sort((a, b) => b.count - a.count);


  // ==================================================
  // COMBINE RECENT KNOWLEDGE
  // ==================================================

  const recentActivity = [

    ...memories.map((memory) => ({
      id: `memory-${memory._id}`,
      type: "memory",
      title: memory.topic || "General Memory",
      description: memory.text || "Saved memory",
      date: memory.createdAt,
      icon: Database,
      color: "text-violet-400",
      background: "bg-violet-500/10",
      label: "Memory",
      path: "/memories",
    })),

    ...documents.map((document) => ({
      id: `pdf-${document._id}`,
      type: "pdf",
      title:
        document.title ||
        document.documentTitle ||
        document.originalFileName ||
        "PDF Document",
      description: document.originalFileName || "PDF document",
      date: document.createdAt,
      icon: FileText,
      color: "text-blue-400",
      background: "bg-blue-500/10",
      label: "Document",
      path: "/documents",
    })),

    ...videos.map((video) => ({
      id: `youtube-${video._id}`,
      type: "youtube",
      title: video.title || "YouTube Video",
      description: video.channelName || "YouTube transcript",
      date: video.createdAt,
      icon: Video,
      color: "text-rose-400",
      background: "bg-rose-500/10",
      label: "YouTube",
      path: "/youtube",
    })),

  ].sort(
    (a, b) =>
      (Date.parse(b.date) || 0) -
      (Date.parse(a.date) || 0)
  );


  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const addedThisWeek = recentActivity.filter((activity) => {
    const timestamp = Date.parse(activity.date);

    return timestamp >= sevenDaysAgo &&
      timestamp <= Date.now();
  }).length;


  const filteredActivity = recentActivity.filter(
    (activity) =>
      activityFilter === "all" ||
      activity.type === activityFilter
  );

  const visibleActivity = showAllActivity
    ? filteredActivity
    : filteredActivity.slice(0, 5);


  const getCount = (key) =>
    failedResources.includes(key)
      ? null
      : data[key].length;


  const totalKnowledge =
    memories.length + documents.length + videos.length;

  const knowledgeIncomplete = [
    "memories",
    "documents",
    "videos",
  ].some((key) => failedResources.includes(key));


  // ==================================================
  // STAT CARDS CONFIGURATION
  // ==================================================

  const statistics = [
    {
      icon: Database,
      label: "Saved Memories",
      value: getCount("memories"),
      description: "Notes, ideas and learnings",
      color: "text-violet-400",
      background: "bg-violet-500/10",
      path: "/memories",
    },
    {
      icon: FileText,
      label: "PDF Documents",
      value: getCount("documents"),
      description: "Your document library",
      color: "text-blue-400",
      background: "bg-blue-500/10",
      path: "/documents",
    },
    {
      icon: Video,
      label: "YouTube Videos",
      value: getCount("videos"),
      description: "Your video library",
      color: "text-rose-400",
      background: "bg-rose-500/10",
      path: "/youtube",
    },
    {
      icon: MessageSquare,
      label: "AI Conversations",
      value: getCount("conversations"),
      description: "Your saved conversations",
      color: "text-emerald-400",
      background: "bg-emerald-500/10",
      path: "/chat",
    },
  ];


  // ==================================================
  // QUICK ACTIONS CONFIGURATION
  // ==================================================

  const quickActions = [
    {
      icon: Plus,
      title: "Add Memory",
      description: "Capture something worth remembering",
      color: "text-violet-400",
      background: "bg-violet-500/10",
      onClick: openAddMemory,
    },
    {
      icon: Upload,
      title: "Upload PDF",
      description: "Add documents to your knowledge base",
      color: "text-blue-400",
      background: "bg-blue-500/10",
      onClick: () => goTo("/documents"),
    },
    {
      icon: Video,
      title: "Add YouTube Video",
      description: "Learn from video transcripts",
      color: "text-rose-400",
      background: "bg-rose-500/10",
      onClick: () => goTo("/youtube"),
    },
    {
      icon: Search,
      title: "Search Knowledge",
      description: "Find information using natural language",
      color: "text-emerald-400",
      background: "bg-emerald-500/10",
      onClick: () => goTo("/search"),
    },
  ];


  // ==================================================
  // UI
  // ==================================================

  return (

    <div className="min-h-screen bg-[#080B14] text-white">


      {/* MOBILE SIDEBAR BACKDROP */}

      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-black/70 backdrop-blur-sm lg:hidden"
        />
      )}


      {/* ========================================== */}
      {/* SIDEBAR */}
      {/* ========================================== */}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col overflow-y-auto border-r border-white/[0.07] bg-[#0B0F1A] p-5 transition-transform duration-300 lg:translate-x-0 ${mobileMenuOpen
          ? "translate-x-0"
          : "-translate-x-full"
          }`}
      >

        {/* Logo */}

        <div className="mb-10 flex items-center justify-between">

          <button
            type="button"
            onClick={() => goTo("/dashboard")}
            className="flex items-center gap-3 text-left"
          >

            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 shadow-lg shadow-indigo-600/20">
              <Brain size={24} />
            </div>

            <div>
              <h1 className="text-xl font-bold tracking-tight">
                Recall_it<span className="text-indigo-400">.</span>
              </h1>

              <p className="mt-0.5 text-[10px] tracking-[0.18em] text-slate-500">
                PERSONAL AI
              </p>
            </div>

          </button>

          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
          >
            <X size={20} />
          </button>

        </div>


        {/* Navigation */}

        <div className="flex-1">

          <p className="mb-4 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-600">
            Workspace
          </p>

          <nav className="space-y-1.5">

            {navigation.map((item) => {

              const Icon = item.icon;

              const isActive =
                location.pathname === item.path;

              return (
                <button
                  type="button"
                  key={item.path}
                  onClick={() => goTo(item.path)}
                  aria-current={
                    isActive ? "page" : undefined
                  }
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${isActive
                    ? "bg-indigo-500/15 font-medium text-indigo-300"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                    }`}
                >

                  <Icon size={18} />

                  <span className="flex-1">
                    {item.name}
                  </span>

                  {isActive && (
                    <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
                  )}

                </button>
              );
            })}

          </nav>

        </div>


        {/* Sidebar AI Card */}

        <div className="mb-6 mt-10 rounded-2xl border border-indigo-500/15 bg-gradient-to-br from-indigo-500/10 to-violet-500/5 p-4">

          <Sparkles
            size={21}
            className="mb-3 text-indigo-400"
          />

          <h3 className="text-sm font-semibold">
            Your second brain.
          </h3>

          <p className="mt-2 text-xs leading-5 text-slate-500">
            Learn more. Remember better.
            Make your knowledge work for you.
          </p>

          <button
            type="button"
            onClick={() => goTo("/chat")}
            className="mt-4 flex items-center gap-2 text-xs font-medium text-indigo-400 hover:text-indigo-300"
          >
            Explore AI
            <ArrowRight size={14} />
          </button>

        </div>


        {/* Account */}

        <div className="border-t border-white/[0.07] pt-5">

          <div className="mb-4 flex items-center gap-3">

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-500/20 bg-indigo-500/15 font-semibold text-indigo-300">
              {user?.name?.charAt(0).toUpperCase() || "U"}
            </div>

            <div className="min-w-0">

              <p className="truncate text-sm font-medium">
                {user?.name || "User"}
              </p>

              <p className="mt-1 truncate text-xs text-slate-500">
                {user?.email}
              </p>

            </div>

          </div>

          {logoutError && (
            <p className="mb-3 text-xs text-red-400">
              {logoutError}
            </p>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-slate-400 transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
          >

            {loggingOut ? (
              <Loader2 size={17} className="animate-spin" />
            ) : (
              <LogOut size={17} />
            )}

            {loggingOut ? "Signing out..." : "Sign out"}

          </button>

        </div>

      </aside>


      {/* ========================================== */}
      {/* MAIN CONTENT */}
      {/* ========================================== */}

      <main className="min-w-0 lg:ml-64">


        {/* TOPBAR */}

        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-white/[0.07] bg-[#080B14]/90 px-4 backdrop-blur-xl sm:px-8">

          <div className="flex items-center gap-3">

            <button
              type="button"
              aria-label="Open navigation"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl border border-white/10 p-2.5 text-slate-400 hover:text-white lg:hidden"
            >
              <Menu size={20} />
            </button>

            <div className="flex items-center gap-2 text-sm">

              <span className="hidden text-slate-500 sm:inline">
                Workspace
              </span>

              <ChevronRight
                size={14}
                className="hidden text-slate-600 sm:block"
              />

              <span className="font-medium text-slate-200">
                Overview
              </span>

            </div>

          </div>

          <div className="flex items-center gap-2 sm:gap-3">

            <button
              type="button"
              onClick={() => fetchDashboard()}
              disabled={loading || isAddMemoryOpen}
              title="Refresh dashboard"
              aria-label="Refresh dashboard"
              className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-2.5 text-slate-400 transition hover:border-indigo-500/40 hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                size={18}
                className={loading ? "animate-spin" : ""}
              />
            </button>

            <button
              type="button"
              onClick={() => goTo("/search")}
              aria-label="Search knowledge"
              className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5 text-sm text-slate-400 transition hover:border-indigo-500/40 hover:text-white"
            >

              <Search size={17} />

              <span className="hidden sm:inline">
                Search knowledge
              </span>

            </button>

            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-sm font-semibold">

              {user?.name?.charAt(0).toUpperCase() || "U"}

            </div>

          </div>

        </header>


        <div className="mx-auto max-w-[1500px] p-4 sm:p-8 xl:p-10">


          {/* WELCOME SECTION */}

          <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">

            <div>

              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-400">
                Your knowledge space
              </p>

              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl xl:text-4xl">

                Welcome back,{" "}

                <span className="text-indigo-300">
                  {user?.name?.trim().split(/\s+/)[0] || "there"}.
                </span>

              </h2>

              <p className="mt-3 text-sm leading-6 text-slate-400">
                Everything you learn, one place to remember.
              </p>

            </div>

            <button
              type="button"
              onClick={openAddMemory}
              disabled={loading}
              className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-medium shadow-lg shadow-indigo-600/15 transition hover:bg-indigo-500 disabled:opacity-50"
            >
              <Plus size={18} />
              Add Memory
            </button>

          </div>


          {/* PARTIAL API ERROR */}

          {failedResources.length > 0 && (
            <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">

              <AlertCircle
                size={19}
                className="shrink-0 text-amber-400"
              />

              <p className="flex-1 text-xs leading-5 text-amber-300">

                Could not load:{" "}

                {resources
                  .filter((resource) =>
                    failedResources.includes(resource.key)
                  )
                  .map((resource) => resource.label)
                  .join(", ")}.

                Some dashboard information may be incomplete.

              </p>

              <button
                type="button"
                disabled={loading}
                onClick={() => fetchDashboard()}
                className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
              >
                Retry
              </button>

            </div>
          )}


          {/* AI HERO SECTION */}

          <section className="relative mb-10 overflow-hidden rounded-3xl border border-indigo-500/20 bg-gradient-to-br from-[#171A35] via-[#14162B] to-[#101522] p-6 sm:p-9">

            {/* Decorative background */}

            <div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-indigo-500/10 blur-[90px]" />

            <div className="relative flex items-center justify-between gap-6">

              <div className="max-w-xl">

                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-400/20 bg-indigo-500/10 px-3 py-1.5 text-[11px] font-medium tracking-wider text-indigo-300">

                  <Sparkles size={14} />
                  RECALL_it AI

                </div>

                <h2 className="text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">

                  Your knowledge.

                  <span className="mt-1 block text-indigo-300">
                    Now conversational.
                  </span>

                </h2>

                <p className="mt-4 max-w-lg text-sm leading-7 text-slate-400">

                  Ask questions, revisit concepts and discover
                  insights from your saved memories, PDF
                  documents and YouTube videos.

                </p>

                <div className="mt-6 flex flex-wrap gap-3">

                  <button
                    type="button"
                    onClick={() => goTo("/chat")}
                    className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-medium transition hover:bg-indigo-500"
                  >

                    <Sparkles size={17} />
                    Ask AI
                    <ArrowUpRight size={16} />

                  </button>

                  <button
                    type="button"
                    onClick={() => goTo("/search")}
                    className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm text-slate-300 transition hover:bg-white/10"
                  >

                    <Search size={17} />
                    Explore knowledge

                  </button>

                </div>

              </div>


              {/* Decorative Knowledge Network */}

              <div
                aria-hidden="true"
                className="relative hidden h-52 w-52 shrink-0 items-center justify-center xl:flex"
              >

                <div className="absolute inset-0 rounded-full border border-indigo-400/10" />

                <div className="absolute inset-5 rounded-full border border-dashed border-indigo-400/20" />

                <div className="absolute inset-10 rounded-full border border-indigo-400/20" />

                <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-indigo-400/30 bg-indigo-500/20 shadow-2xl shadow-indigo-500/20">

                  <Brain
                    size={42}
                    className="text-indigo-300"
                  />

                </div>

                <div className="absolute left-1/2 top-0 flex h-11 w-11 -translate-x-1/2 items-center justify-center rounded-xl border border-violet-500/20 bg-[#20213A]">

                  <Database
                    size={21}
                    className="text-violet-400"
                  />

                </div>

                <div className="absolute bottom-5 left-0 flex h-11 w-11 items-center justify-center rounded-xl border border-blue-500/20 bg-[#20213A]">

                  <FileText
                    size={21}
                    className="text-blue-400"
                  />

                </div>

                <div className="absolute bottom-5 right-0 flex h-11 w-11 items-center justify-center rounded-xl border border-rose-500/20 bg-[#20213A]">

                  <Video
                    size={21}
                    className="text-rose-400"
                  />

                </div>

              </div>

            </div>

          </section>


          {/* ================================== */}
          {/* KNOWLEDGE STATISTICS */}
          {/* ================================== */}

          <section className="mb-10">

            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">

              <div>

                <h3 className="text-lg font-semibold">
                  Knowledge overview
                </h3>

                <p className="mt-1 text-xs text-slate-500">
                  Your personal knowledge library at a glance.
                </p>

              </div>

              <span className="flex items-center gap-2 text-xs text-slate-500">

                <span
                  className={`h-2 w-2 rounded-full ${loading
                    ? "animate-pulse bg-indigo-400"
                    : failedResources.length
                      ? "bg-amber-400"
                      : "bg-emerald-400"
                    }`}
                />

                {loading
                  ? "Loading..."
                  : failedResources.length
                    ? "Partial data"
                    : "Up to date"}

              </span>

            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

              {statistics.map((stat) => (

                <StatCard
                  key={stat.label}
                  {...stat}
                  loading={loading}
                  onClick={() => goTo(stat.path)}
                />

              ))}

            </div>

          </section>


          {/* ================================== */}
          {/* QUICK ACTIONS */}
          {/* ================================== */}

          <section className="mb-10">

            <h3 className="mb-5 text-lg font-semibold">
              Quick actions
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

              {quickActions.map((action) => (

                <QuickAction
                  key={action.title}
                  {...action}
                  onClick={action.onClick}
                />

              ))}

            </div>

          </section>


          {/* ================================== */}
          {/* ACTIVITY AND KNOWLEDGE INSIGHTS */}
          {/* ================================== */}

          <div className="grid grid-cols-1 gap-6 2xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">


            {/* RECENT ACTIVITY */}

            <section className="min-w-0 rounded-2xl border border-white/[0.07] bg-[#101522] p-5 sm:p-6">

              <div className="mb-6 flex items-center justify-between gap-3">

                <div>

                  <h3 className="text-lg font-semibold">
                    Recent knowledge
                  </h3>

                  <p className="mt-1 text-xs text-slate-500">
                    Your latest saved content.
                  </p>

                </div>

                <div className="rounded-xl bg-indigo-500/10 p-3">

                  <Clock
                    size={19}
                    className="text-indigo-400"
                  />

                </div>

              </div>


              {/* Activity filters */}

              <div className="mb-5 flex flex-wrap gap-2">

                {[
                  { label: "All", value: "all" },
                  { label: "Memories", value: "memory" },
                  { label: "PDFs", value: "pdf" },
                  { label: "YouTube", value: "youtube" },
                ].map((filter) => (

                  <button
                    type="button"
                    key={filter.value}
                    aria-pressed={
                      activityFilter === filter.value
                    }
                    onClick={() => {
                      setActivityFilter(filter.value);
                      setShowAllActivity(false);
                    }}
                    className={`rounded-lg border px-3 py-2 text-xs transition ${activityFilter === filter.value
                      ? "border-indigo-500/30 bg-indigo-500/10 text-indigo-300"
                      : "border-white/[0.07] text-slate-400 hover:bg-white/5 hover:text-white"
                      }`}
                  >

                    {filter.label}

                  </button>

                ))}

              </div>


              {/* Activity loading */}

              {loading ? (

                <div className="space-y-4">

                  {[1, 2, 3].map((item) => (

                    <div
                      key={item}
                      className="flex animate-pulse items-center gap-4 rounded-xl border border-white/5 p-4"
                    >

                      <div className="h-11 w-11 rounded-xl bg-slate-800" />

                      <div className="flex-1 space-y-2">

                        <div className="h-3 w-1/2 rounded bg-slate-800" />

                        <div className="h-3 w-3/4 rounded bg-slate-800/70" />

                      </div>

                    </div>

                  ))}

                </div>

              ) : visibleActivity.length === 0 ? (

                <div className="py-12 text-center">

                  <Database
                    size={34}
                    className="mx-auto mb-4 text-slate-600"
                  />

                  <h4 className="text-sm font-medium text-slate-300">

                    {knowledgeIncomplete
                      ? "No available activity"
                      : "Nothing saved here yet"}

                  </h4>

                  <p className="mt-2 text-xs leading-6 text-slate-500">
                    Add memories, documents or videos
                    to build your knowledge library.
                  </p>

                  <button
                    type="button"
                    onClick={() => {
                      if (activityFilter === "pdf") {
                        goTo("/documents");
                      } else if (activityFilter === "youtube") {
                        goTo("/youtube");
                      } else {
                        openAddMemory();
                      }
                    }}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-500/10 px-4 py-2.5 text-xs text-indigo-300 hover:bg-indigo-500/20"
                  >

                    <Plus size={15} />
                    Add knowledge

                  </button>

                </div>

              ) : (

                <div className="space-y-2">

                  {visibleActivity.map((activity) => {

                    const Icon = activity.icon;

                    return (

                      <button
                        type="button"
                        key={activity.id}
                        onClick={() => goTo(activity.path)}
                        className="group flex w-full items-center gap-3 rounded-xl border border-transparent p-3 text-left transition hover:border-white/[0.07] hover:bg-white/[0.03]"
                      >

                        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${activity.background}`}>

                          <Icon
                            size={19}
                            className={activity.color}
                          />

                        </div>

                        <div className="min-w-0 flex-1">

                          <h4 className="truncate text-sm font-medium text-slate-200">
                            {activity.title}
                          </h4>

                          <p className="mt-1 truncate text-xs text-slate-500">
                            {activity.description}
                          </p>

                          <div className="mt-2 flex flex-wrap items-center gap-2">

                            <span className={`text-[10px] ${activity.color}`}>
                              {activity.label}
                            </span>

                            <span className="text-[10px] text-slate-600">
                              •
                            </span>

                            <span className="text-[10px] text-slate-500">
                              {formatDate(activity.date)}
                            </span>

                          </div>

                        </div>

                        <ChevronRight
                          size={16}
                          className="shrink-0 text-slate-600 group-hover:text-indigo-400"
                        />

                      </button>

                    );
                  })}

                </div>

              )}


              {/* Expand activity */}

              {!loading && filteredActivity.length > 5 && (

                <button
                  type="button"
                  onClick={() =>
                    setShowAllActivity((previous) => !previous)
                  }
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.07] py-3 text-xs font-medium text-indigo-400 transition hover:bg-indigo-500/5"
                >

                  {showAllActivity
                    ? "Show less"
                    : `View all ${filteredActivity.length} items`}

                  <ArrowRight size={14} />

                </button>

              )}

            </section>


            {/* RIGHT SIDE INSIGHTS */}

            <div className="min-w-0 space-y-6">


              {/* Knowledge distribution */}

              <section className="rounded-2xl border border-white/[0.07] bg-[#101522] p-6">

                <div className="mb-6 flex items-center justify-between">

                  <div>

                    <h3 className="font-semibold">
                      Knowledge distribution
                    </h3>

                    <p className="mt-1 text-xs text-slate-500">
                      Your saved sources
                    </p>

                  </div>

                  <Layers
                    size={20}
                    className="text-indigo-400"
                  />

                </div>

                <h4 className="text-3xl font-semibold">

                  {loading || knowledgeIncomplete
                    ? "—"
                    : totalKnowledge}

                </h4>

                <p className="mt-1 text-xs text-slate-500">
                  Total knowledge items
                </p>


                {/* Distribution bar */}

                <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-slate-800">

                  {!loading &&
                    !knowledgeIncomplete &&
                    totalKnowledge > 0 && (

                      <>
                        <div
                          className="bg-violet-500"
                          style={{
                            width: `${memories.length / totalKnowledge * 100}%`,
                          }}
                        />

                        <div
                          className="bg-blue-500"
                          style={{
                            width: `${documents.length / totalKnowledge * 100}%`,
                          }}
                        />

                        <div
                          className="bg-rose-500"
                          style={{
                            width: `${videos.length / totalKnowledge * 100}%`,
                          }}
                        />
                      </>

                    )}

                </div>


                <div className="mt-6 space-y-4">

                  {[
                    {
                      key: "memories",
                      label: "Memories",
                      color: "bg-violet-500",
                      path: "/memories",
                    },
                    {
                      key: "documents",
                      label: "Documents",
                      color: "bg-blue-500",
                      path: "/documents",
                    },
                    {
                      key: "videos",
                      label: "YouTube",
                      color: "bg-rose-500",
                      path: "/youtube",
                    },
                  ].map((item) => (

                    <button
                      type="button"
                      key={item.key}
                      onClick={() => goTo(item.path)}
                      className="group flex w-full items-center gap-3 text-sm"
                    >

                      <span className={`h-2.5 w-2.5 rounded-full ${item.color}`} />

                      <span className="flex-1 text-left text-slate-400 group-hover:text-white">
                        {item.label}
                      </span>

                      <span className="font-medium text-slate-200">

                        {loading
                          ? "—"
                          : getCount(item.key) ?? "—"}

                      </span>

                      <ChevronRight
                        size={14}
                        className="text-slate-600"
                      />

                    </button>

                  ))}

                </div>

              </section>


              {/* Learning Activity */}

              <section className="rounded-2xl border border-white/[0.07] bg-[#101522] p-6">

                <div className="flex items-center gap-3">

                  <div className="rounded-xl bg-emerald-500/10 p-3">

                    <Clock
                      size={21}
                      className="text-emerald-400"
                    />

                  </div>

                  <div>

                    <h3 className="text-2xl font-semibold">

                      {loading || knowledgeIncomplete
                        ? "—"
                        : addedThisWeek}

                    </h3>

                    <p className="mt-1 text-xs text-slate-500">
                      Items added in the last 7 days
                    </p>

                  </div>

                </div>

                <p className="mt-4 text-xs leading-6 text-slate-400">
                  Keep capturing what you learn.
                  Small additions build a useful knowledge base.
                </p>

              </section>


              {/* Topics */}

              <section className="rounded-2xl border border-white/[0.07] bg-[#101522] p-6">

                <div className="mb-5 flex items-center justify-between gap-3">

                  <div>

                    <h3 className="font-semibold">
                      Memory topics
                    </h3>

                    <p className="mt-1 text-xs text-slate-500">

                      {loading || failedResources.includes("memories")
                        ? "—"
                        : topics.length} unique topics

                    </p>

                  </div>

                  <Brain
                    size={21}
                    className="text-violet-400"
                  />

                </div>

                {loading ? (

                  <p className="text-xs text-slate-500">
                    Loading topics...
                  </p>

                ) : failedResources.includes("memories") ? (

                  <p className="text-xs text-amber-300">
                    Memory topics could not be loaded.
                  </p>

                ) : topics.length === 0 ? (

                  <p className="text-xs leading-6 text-slate-500">
                    Topics will appear when you save memories.
                  </p>

                ) : (

                  <div className="flex flex-wrap gap-2">

                    {topics.slice(0, 12).map((topic) => (

                      <span
                        key={topic.name}
                        className="inline-flex items-center gap-2 rounded-lg border border-violet-500/15 bg-violet-500/[0.07] px-3 py-2 text-xs text-violet-300"
                      >

                        {topic.name}

                        <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] text-violet-400">
                          {topic.count}
                        </span>

                      </span>

                    ))}

                  </div>

                )}

                <button
                  type="button"
                  onClick={() => goTo("/memories")}
                  className="mt-5 flex items-center gap-2 text-xs font-medium text-indigo-400 hover:text-indigo-300"
                >

                  Explore memories
                  <ArrowRight size={14} />

                </button>

              </section>

            </div>

          </div>


          {/* FOOTER */}

          <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.07] py-6">

            {/* Branding */}
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Brain size={15} />
              <span>Recall_it — Your personal knowledge workspace</span>
            </div>



            {/* Developer signature */}
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span>Built with</span>

              <Heart
                size={17}
                strokeWidth={1.8}
                className="text-red-500 fill-red-500"
              />

              <span>by</span>

              <span className="font-medium text-indigo-300">
                Swapnil.
              </span>
            </div>

          </footer>

        </div>

      </main>


      {/* ========================================== */}
      {/* EXISTING ADD MEMORY MODAL */}
      {/* ========================================== */}

      <AddMemoryModal
        isOpen={isAddMemoryOpen}
        onClose={() => setIsAddMemoryOpen(false)}
        onMemoryCreated={handleMemoryCreated}
      />

    </div>

  );
}

export default Dashboard;
