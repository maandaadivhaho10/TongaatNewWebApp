import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import api from "../../API/axiosInstance";
import { useAuth } from "../../context/AuthContext";

import {
  CalendarDays,
  Plus,
  Search,
  ArrowLeft,
  CheckCircle2,
  FileText,
  AlertCircle,
  RefreshCw,
  Loader2,
  MoreVertical,
  Pencil,
  Trash2,
  Save,
  XCircle,
} from "lucide-react";

const NAVY = "#201E64";
const EVENTS_ENDPOINT = "/esd-activities";

const STATUS_OPTIONS = [
  { value: "SCHEDULED", label: "Scheduled" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

const EMPTY_FORM = {
  name: "",
  description: "",
  date: "",
  status: "SCHEDULED",
};

// ======================================================
// API
// ======================================================

async function requestActivities(path = "", options = {}) {
  const {
    method = "GET",
    body,
    headers,
    ...rest
  } = options;

  try {
    const response = await api.request({
      url: `${EVENTS_ENDPOINT}${path}`,
      method,
      data: body,
      headers,
      ...rest,
    });

    if (response.data?.success === false) {
      throw new Error(
        response.data.message || "Request failed."
      );
    }

    return response.data;
  } catch (error) {
    if (error.response?.status === 401) {
      throw new Error(
        "Your session could not be authenticated. Please log in again."
      );
    }

    if (error.response?.status === 403) {
      throw new Error(
        "You do not have permission to perform this action."
      );
    }

    throw new Error(
      error.response?.data?.message ||
      error.message ||
      "Unable to complete the request."
    );
  }
}

// ======================================================
// HELPERS
// ======================================================

function normalizeActivity(activity) {
  const rawDate = activity.activity_date;

  return {
    ...activity,
    id: activity.activity_id ?? activity.id,
    date:
      typeof rawDate === "string"
        ? rawDate.slice(0, 10)
        : rawDate
          ? new Date(rawDate).toISOString().slice(0, 10)
          : "",
    description: activity.description || "",
    status: activity.status || "SCHEDULED",
    accepted_count: Number(activity.accepted_count ?? 0),
    declined_count: Number(activity.declined_count ?? 0),
  };
}

function formatDate(date) {
  if (!date) return "Not scheduled";

  const parsed = new Date(
    `${String(date).slice(0, 10)}T00:00:00`
  );

  if (Number.isNaN(parsed.getTime())) {
    return String(date);
  }

  return parsed.toLocaleDateString("en-ZA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function statusLabel(status) {
  return (
    STATUS_OPTIONS.find((s) => s.value === status)
      ?.label || status
  );
}

// ======================================================
// EVENT ACTIONS MENU
// ======================================================

function EventActionsMenu({ item, onEdit, onDelete }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (event) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={`Actions for ${item.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex h-8 w-8 items-center justify-center text-neutral-500 transition hover:bg-neutral-100 hover:text-[#201E64] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#201E64]"
      >
        <MoreVertical className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-20 mt-1 w-36 border border-neutral-200 bg-white py-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onEdit(item);
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-[#201E64] hover:bg-neutral-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onDelete(item);
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold text-red-700 hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      )}
    </div>
  );
}

// ======================================================
// MAIN SCREEN
// ======================================================

export default function MeetingsWorkshopsScreen() {
  const {
    isAuthenticated,
    loading: authLoading,
  } = useAuth();

  const [events, setEvents] = useState([]);
  const [activeTab, setActiveTab] = useState("events");
  const [search, setSearch] = useState("");

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);

  const [success, setSuccess] = useState("");
  const [expanded, setExpanded] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const isEditing = editingId !== null;

  // ====================================================
  // FETCH EVENTS
  // ====================================================

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await requestActivities();

      if (!Array.isArray(response.data)) {
        throw new Error(
          "Unexpected API response: expected an array in data."
        );
      }

      setEvents(response.data.map(normalizeActivity));
    } catch (err) {
      setError(
        err.message || "Failed to load events."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;

    if (!isAuthenticated) {
      setLoading(false);
      setEvents([]);
      setError("Please log in to view events.");
      return;
    }

    loadEvents();
  }, [
    authLoading,
    isAuthenticated,
    loadEvents,
  ]);

  // Close the delete dialog with the Escape key
  useEffect(() => {
    if (!deleteTarget) return undefined;

    const onKeyDown = (e) => {
      if (e.key === "Escape" && !deleting) {
        setDeleteTarget(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () =>
      window.removeEventListener("keydown", onKeyDown);
  }, [deleteTarget, deleting]);

  // ====================================================
  // FILTER EVENTS
  // ====================================================

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();

    return events.filter((item) =>
      `${item.name || ""} ${item.description || ""} ${item.date || ""} ${statusLabel(item.status)}`
        .toLowerCase()
        .includes(q)
    );
  }, [events, search]);

  // ====================================================
  // FORM HELPERS
  // ====================================================

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const openCreate = () => {
    resetForm();
    setActiveTab("form");
    setError("");
    setSuccess("");
  };

  const openEdit = (item) => {
    setForm({
      name: item.name || "",
      description: item.description || "",
      date: item.date || "",
      status: item.status || "SCHEDULED",
    });
    setEditingId(item.id);
    setActiveTab("form");
    setError("");
    setSuccess("");
  };

  const backToList = () => {
    resetForm();
    setActiveTab("events");
    setError("");
  };

  // ====================================================
  // CREATE / UPDATE EVENT
  // ====================================================

  async function handleSubmit(e) {
    e.preventDefault();

    const name = form.name.trim();
    const description = form.description.trim();
    const activity_date = form.date;

    if (
      !name ||
      !description ||
      !activity_date ||
      saving
    ) {
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      // Send a plain object to Axios.
      // Do not use JSON.stringify here.
      if (isEditing) {
        await requestActivities(`/${editingId}`, {
          method: "PUT",
          body: {
            name,
            description,
            activity_date,
            status: form.status,
          },
        });
      } else {
        await requestActivities("", {
          method: "POST",
          body: {
            name,
            description,
            activity_date,
          },
        });
      }

      const message = isEditing
        ? "Event updated successfully."
        : "Event created successfully.";

      resetForm();
      setActiveTab("events");
      setSearch("");

      await loadEvents();

      setSuccess(message);
    } catch (err) {
      setError(
        err.message ||
          (isEditing
            ? "Failed to update event."
            : "Failed to create event.")
      );
    } finally {
      setSaving(false);
    }
  }

  // ====================================================
  // DELETE EVENT
  // ====================================================

  async function handleConfirmDelete() {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    setError("");
    setSuccess("");

    try {
      await requestActivities(`/${deleteTarget.id}`, {
        method: "DELETE",
      });

      setEvents((old) =>
        old.filter((item) => item.id !== deleteTarget.id)
      );
      setExpanded((old) =>
        old.filter((id) => id !== deleteTarget.id)
      );
      setDeleteTarget(null);
      setSuccess("Event deleted successfully.");
    } catch (err) {
      setDeleteTarget(null);
      setError(
        err.message || "Failed to delete event."
      );
    } finally {
      setDeleting(false);
    }
  }

  const inputClass = `
    w-full border border-neutral-300 bg-white
    px-3 text-xs outline-none
    focus:border-[#201E64]
    focus:ring-1 focus:ring-[#201E64]/10
    sm:text-sm
  `;

  // ====================================================
  // RENDER
  // ====================================================

  return (
    <div className="w-full min-w-0">

      {/* HEADER */}
      <header className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1
            className="text-2xl font-extrabold tracking-tight sm:text-3xl"
            style={{ color: NAVY }}
          >
            Events
          </h1>

          <p className="mt-1 text-xs leading-5 text-neutral-500 sm:text-sm">
            Create and manage events for registered
            suppliers and SMMEs.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-10 items-center justify-center gap-2 bg-[#201E64] px-4 text-xs font-bold text-white hover:bg-[#2B2889]"
        >
          <Plus className="h-4 w-4" />
          Create Event
        </button>
      </header>

      {/* EVENT STATISTICS */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-between border border-neutral-200 bg-white p-4 shadow-sm">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-400">
              Total Events
            </p>

            <p
              className="mt-1 text-2xl font-extrabold"
              style={{ color: NAVY }}
            >
              {events.length}
            </p>
          </div>

          <div className="flex h-10 w-10 items-center justify-center bg-[#201E64]/10">
            <CalendarDays
              className="h-5 w-5"
              style={{ color: NAVY }}
            />
          </div>
        </div>
      </div>

      {/* TABS */}
      <nav
        className="flex gap-1 border-b border-neutral-200"
        aria-label="Events tabs"
      >
        <button
          type="button"
          onClick={backToList}
          className={`flex h-11 items-center gap-2 border-b-2 px-4 text-xs font-bold ${
            activeTab === "events"
              ? "border-[#201E64] text-[#201E64]"
              : "border-transparent text-neutral-500 hover:text-[#201E64]"
          }`}
        >
          <CalendarDays className="h-4 w-4" />
          All Events

          <span className="bg-neutral-100 px-2 py-0.5 text-[10px]">
            {events.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            if (activeTab === "form" && isEditing) {
              // Already editing: stay on the form
              return;
            }
            openCreate();
          }}
          className={`flex h-11 items-center gap-2 border-b-2 px-4 text-xs font-bold ${
            activeTab === "form"
              ? "border-[#201E64] text-[#201E64]"
              : "border-transparent text-neutral-500 hover:text-[#201E64]"
          }`}
        >
          {isEditing ? (
            <Pencil className="h-4 w-4" />
          ) : (
            <Plus className="h-4 w-4" />
          )}
          {isEditing ? "Edit Event" : "Create Event"}
        </button>
      </nav>

      {/* ERROR */}
      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 border border-red-200 bg-red-50 p-3 text-xs text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* ALL EVENTS */}
      {activeTab === "events" ? (
        <section className="mt-5">

          {/* SUCCESS */}
          {success && (
            <div
              role="status"
              className="mb-4 flex items-center gap-2 border border-green-200 bg-green-50 p-3 text-xs text-green-700"
            >
              <CheckCircle2 className="h-4 w-4" />
              {success}
            </div>
          )}

          {/* SEARCH AND REFRESH */}
          <div className="flex flex-col gap-3 border border-neutral-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-4">
            <div className="relative w-full max-w-md">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />

              <input
                type="search"
                value={search}
                onChange={(e) =>
                  setSearch(e.target.value)
                }
                placeholder="Search events..."
                className="h-10 w-full border border-neutral-300 bg-white pl-9 pr-3 text-xs outline-none focus:border-[#201E64] sm:text-sm"
              />
            </div>

            <button
              type="button"
              onClick={loadEvents}
              disabled={loading}
              className="inline-flex h-10 items-center justify-center gap-2 border border-neutral-300 px-3 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${
                  loading ? "animate-spin" : ""
                }`}
              />
              Refresh
            </button>
          </div>

          {/* CREATED EVENTS HEADER */}
          <div className="mb-3 mt-4 flex items-center justify-between">
            <h2
              className="text-sm font-bold sm:text-base"
              style={{ color: NAVY }}
            >
              Created Events
            </h2>

            <span className="text-xs text-neutral-500">
              {filtered.length}{" "}
              {filtered.length === 1
                ? "result"
                : "results"}
            </span>
          </div>

          {/* EVENT LIST */}
          {loading ? (
            <div className="flex items-center justify-center gap-2 border border-neutral-200 bg-white p-10 text-sm text-neutral-500">
              <Loader2 className="h-5 w-5 animate-spin" />
              Loading events...
            </div>
          ) : filtered.length ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((item) => (
                <article
                  key={item.id}
                  className="flex min-w-0 flex-col border border-neutral-200 bg-white p-4 shadow-sm transition hover:border-[#201E64]/30"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex h-9 w-9 items-center justify-center bg-[#201E64]/10">
                      <FileText
                        className="h-4 w-4"
                        style={{ color: NAVY }}
                      />
                    </div>

                    <EventActionsMenu
                      item={item}
                      onEdit={openEdit}
                      onDelete={setDeleteTarget}
                    />
                  </div>

                  <p className="mt-3 text-[10px] font-bold uppercase tracking-wide text-neutral-400">
                    Event
                  </p>

                  <h3
                    className="mt-1 break-words text-sm font-bold"
                    style={{ color: NAVY }}
                  >
                    {item.name}
                  </h3>

                  <div className="mt-3 flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-[#201E64]" />

                    <span className="text-xs font-semibold text-neutral-700">
                      {formatDate(item.date)}
                    </span>
                  </div>

                  <p
                    className={`mt-3 whitespace-pre-wrap break-words text-xs leading-5 text-neutral-500 ${
                      expanded.includes(item.id)
                        ? ""
                        : "line-clamp-3"
                    }`}
                  >
                    {item.description}
                  </p>

                  {item.description.length > 130 && (
                    <button
                      type="button"
                      className="mt-2 self-start text-xs font-semibold text-[#201E64]"
                      onClick={() =>
                        setExpanded((old) =>
                          old.includes(item.id)
                            ? old.filter(
                                (id) => id !== item.id
                              )
                            : [...old, item.id]
                        )
                      }
                    >
                      {expanded.includes(item.id)
                        ? "See less"
                        : "See more"}
                    </button>
                  )}

                  {/* PARTICIPANT RESPONSE COUNTS */}
                  <div className="mt-auto pt-4">
                    <div className="grid grid-cols-2 gap-2 border-t border-neutral-100 pt-3">
                      <div className="flex items-center justify-between border border-green-200 bg-green-50 px-2.5 py-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-green-700">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          Accepted
                        </span>

                        <span
                          className="text-xs font-extrabold text-green-800"
                          aria-label={`Accepted count for ${item.name}`}
                        >
                          {item.accepted_count}
                        </span>
                      </div>

                      <div className="flex items-center justify-between border border-red-200 bg-red-50 px-2.5 py-2">
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-red-700">
                          <XCircle className="h-3.5 w-3.5 shrink-0" />
                          Declined
                        </span>

                        <span
                          className="text-xs font-extrabold text-red-800"
                          aria-label={`Declined count for ${item.name}`}
                        >
                          {item.declined_count}
                        </span>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="border border-neutral-200 bg-white px-4 py-10 text-center text-sm text-neutral-500">
              {error
                ? "Events could not be loaded."
                : "No events found."}
            </div>
          )}
        </section>
      ) : (

        /* CREATE / EDIT EVENT FORM */
        <section className="mx-auto mt-5 max-w-3xl">
          <div className="mb-4">
            <h2
              className="text-base font-bold sm:text-lg"
              style={{ color: NAVY }}
            >
              {isEditing ? "Edit Event" : "Create Event"}
            </h2>

            <p className="mt-1 text-xs text-neutral-500">
              {isEditing
                ? "Update the event details, date and status."
                : "Enter the event name, description and date."}
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="border border-neutral-200 bg-white p-4 shadow-sm sm:p-5"
          >
            {/* EVENT NAME */}
            <div>
              <label
                htmlFor="event-name"
                className="mb-1.5 block text-xs font-semibold text-neutral-700"
              >
                Event Name{" "}
                <span className="text-red-600">*</span>
              </label>

              <input
                id="event-name"
                name="name"
                type="text"
                required
                maxLength={150}
                value={form.name}
                onChange={(e) =>
                  setForm((old) => ({
                    ...old,
                    name: e.target.value,
                  }))
                }
                placeholder="Enter event name"
                className={`h-10 ${inputClass}`}
              />
            </div>

            {/* DESCRIPTION */}
            <div className="mt-4">
              <label
                htmlFor="event-description"
                className="mb-1.5 block text-xs font-semibold text-neutral-700"
              >
                Description{" "}
                <span className="text-red-600">*</span>
              </label>

              <textarea
                id="event-description"
                name="description"
                required
                rows={5}
                value={form.description}
                onChange={(e) =>
                  setForm((old) => ({
                    ...old,
                    description: e.target.value,
                  }))
                }
                placeholder="Describe the event..."
                className={`resize-y py-2.5 ${inputClass}`}
              />
            </div>

            {/* EVENT DATE */}
            <div className="mt-4">
              <label
                htmlFor="event-date"
                className="mb-1.5 block text-xs font-semibold text-neutral-700"
              >
                Event Date{" "}
                <span className="text-red-600">*</span>
              </label>

              <input
                id="event-date"
                name="date"
                type="date"
                required
                value={form.date}
                onChange={(e) =>
                  setForm((old) => ({
                    ...old,
                    date: e.target.value,
                  }))
                }
                className={`h-10 ${inputClass}`}
              />
            </div>

            {/* STATUS (edit only) */}
            {isEditing && (
              <div className="mt-4">
                <label
                  htmlFor="event-status"
                  className="mb-1.5 block text-xs font-semibold text-neutral-700"
                >
                  Status
                </label>

                <select
                  id="event-status"
                  name="status"
                  value={form.status}
                  onChange={(e) =>
                    setForm((old) => ({
                      ...old,
                      status: e.target.value,
                    }))
                  }
                  className={`h-10 ${inputClass}`}
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option
                      key={option.value}
                      value={option.value}
                    >
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* FORM BUTTONS */}
            <div className="mt-5 flex flex-col-reverse gap-2 border-t border-neutral-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={backToList}
                disabled={saving}
                className="inline-flex h-10 items-center justify-center gap-2 border border-neutral-300 px-5 text-xs font-bold text-neutral-700 disabled:opacity-50"
              >
                <ArrowLeft className="h-4 w-4" />
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 items-center justify-center gap-2 bg-[#201E64] px-5 text-xs font-bold text-white hover:bg-[#2B2889] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isEditing ? (
                  <Save className="h-4 w-4" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}

                {saving
                  ? isEditing
                    ? "Saving..."
                    : "Creating..."
                  : isEditing
                    ? "Save Changes"
                    : "Create Event"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* DELETE CONFIRMATION */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => {
            if (!deleting) setDeleteTarget(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-event-title"
            className="w-full max-w-md border border-neutral-200 bg-white p-5 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-red-50">
                <Trash2 className="h-5 w-5 text-red-700" />
              </div>

              <div className="min-w-0">
                <h2
                  id="delete-event-title"
                  className="text-base font-bold"
                  style={{ color: NAVY }}
                >
                  Delete Event
                </h2>

                <p className="mt-1 break-words text-xs leading-5 text-neutral-600">
                  Are you sure you want to delete{" "}
                  <span className="font-bold">
                    {deleteTarget.name}
                  </span>
                  ? This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-col-reverse gap-2 border-t border-neutral-100 pt-4 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="inline-flex h-10 items-center justify-center border border-neutral-300 px-5 text-xs font-bold text-neutral-700 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="inline-flex h-10 items-center justify-center gap-2 bg-red-700 px-5 text-xs font-bold text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                {deleting ? "Deleting..." : "Delete Event"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}