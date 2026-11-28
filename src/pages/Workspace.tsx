import { type CSSProperties, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { authClient } from "../lib/auth";

const API = import.meta.env.VITE_API_URL || "https://support-ticket-dashboard.onrender.com";
async function requestNotificationPermission() {

  if (!("Notification" in window)) {
    return;
  }


  if (Notification.permission === "default") {

    await Notification.requestPermission();

  }

}


function sendSystemDeadlineNotification(ticket: Ticket) {

  if (
    "Notification" in window &&
    Notification.permission === "granted"
  ) {

    new Notification(
      "Support Ticket Deadline",
      {
        body:
          `${ticket.subject || "Ticket"} - ${ticket.deadlineStatus}`,
      }
    );

  }

}

const GMAIL_AUTH_TOKEN_KEY = "gmailAuthToken";

type Ticket = {
  _id?: string;
  gmailMessageId?: string;
  gmailThreadId?: string;
  sender?: string;
  subject?: string;
  body?: string;
  summary?: string;
  category?: string;
  priority?: string;
  sentiment?: string;
  status?: string;
  receivedAt?: string;
  deletedAt?: string | null;
  expiresAt?: string | null;
  deadline?: string | null;
  deadlineReason?: string;
  deadlineStatus?: string;
  calendarEventId?: string | null;
  calendarEventLink?: string | null;
  calendarEventStatus?: string;
  calendarEventType?: string;
  calendarEventError?: string;
  calendarEventCreatedAt?: string | null;
  calendarEvents?: CalendarEventRecord[];
  replyDraft?: string;
  sentReply?: string;
  replySentAt?: string | null;
  escalationRisk?: string;
  escalationRecommendation?: string;
  isEscalated?: boolean;
  escalatedAt?: string | null;
  escalationReason?: string;
  suggestedResponse?: string;
  isTicket?: boolean;
};

type CalendarEventRecord = {
  type?: string;
  title?: string;
  dateTime?: string | null;
  reason?: string;
  calendarEventId?: string | null;
  calendarEventLink?: string | null;
  calendarEventStatus?: string;
  calendarEventError?: string;
  calendarEventCreatedAt?: string | null;
};

type ReplyDraftState = {
  draft: string;
  source: string;
  loading: boolean;
  sending: boolean;
  error: string;
  success: string;
};

type SessionUser = {
  email?: string;
  image?: string;
  picture?: string;
  avatar_url?: string;
  displayName?: string;
  full_name?: string;
  name?: string;
  raw_user_meta_data?: {
    full_name?: string;
    name?: string;
  };
  user_metadata?: {
    full_name?: string;
    name?: string;
  };
};

const initialTickets: Ticket[] = [
  {
    _id: "demo-1",
    sender: "customer@example.com",
    subject: "Unable to access my account",
    summary: "Customer is unable to log into their account.",
    category: "Technical",
    priority: "High",
    sentiment: "Negative",
    status: "Open",
  },
  {
    _id: "demo-2",
    sender: "client@example.com",
    subject: "Question about billing",
    summary: "Customer wants clarification regarding their latest bill.",
    category: "Billing",
    priority: "Medium",
    sentiment: "Neutral",
    status: "Open",
  },
];

function priorityClass(priority?: string) {
  const value = (priority || "Medium").toLowerCase();

  if (value === "high" || value === "urgent") {
    return "badge badge-red";
  }

  if (value === "medium") {
    return "badge badge-yellow";
  }

  return "badge badge-green";
}

function ticketId(ticket: Ticket) {
  return ticket._id || ticket.gmailMessageId || "";
}

function openGoogleCalendar(url?: string | null) {
  window.open(
    url || "https://calendar.google.com/calendar/r",
    "_blank",
    "noopener,noreferrer"
  );
}

function hasUsableSender(sender?: string) {
  return /[^\s@]+@[^\s@]+\.[^\s@]+/.test(sender || "");
}

function daysRemaining(date?: string | null) {
  if (!date) {
    return "30 days";
  }

  const ms =
    new Date(date).getTime() - Date.now();
  const days = Math.max(
    0,
    Math.ceil(ms / (24 * 60 * 60 * 1000))
  );

  return `${days} day${days === 1 ? "" : "s"}`;
}

function getGreeting() {
  const hour = new Date().getHours();

  if (hour < 12) {
    return "Good morning";
  }

  if (hour < 17) {
    return "Good afternoon";
  }

  return "Good evening";
}

function getGmailAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem(GMAIL_AUTH_TOKEN_KEY);

  return token
    ? {
        Authorization: `Bearer ${token}`,
      }
    : {};
}

function formatDisplayName(user: SessionUser | null) {
  const rawName =
    user?.name ||
    user?.displayName ||
    user?.full_name ||
    user?.user_metadata?.name ||
    user?.user_metadata?.full_name ||
    user?.raw_user_meta_data?.name ||
    user?.raw_user_meta_data?.full_name ||
    user?.email?.split("@")[0] ||
    "there";
  const cleanName = rawName.trim();

  if (!cleanName || cleanName.toLowerCase() === "there") {
    return "there";
  }

  return cleanName
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getInitials(user: SessionUser | null) {
  const displayName = formatDisplayName(user);

  if (displayName === "there") {
    return "ME";
  }

  const parts = displayName.split(/\s+/);
  const initials =
    parts.length > 1
      ? `${parts[0][0]}${parts[1][0]}`
      : displayName.slice(0, 2);

  return initials.toUpperCase();
}

function getProfileImage(user: SessionUser | null, gmailProfileImage: string) {
  return (
    gmailProfileImage ||
    user?.image ||
    user?.picture ||
    user?.avatar_url ||
    ""
  );
}

function percentOf(value: number, total: number) {
  if (total <= 0) {
    return 0;
  }

  return Math.round((value / total) * 100);
}

function CategoryIcon({ category, subject, sender }: { category?: string; subject?: string; sender?: string }) {
  const cat = (category || "").toLowerCase();
  const text = `${subject || ""} ${sender || ""}`.toLowerCase();
  const combined = `${cat} ${text}`;

  // 1. Social & Networking (LinkedIn, Twitter, Slack, GitHub, Social)
  if (combined.includes("linkedin") || combined.includes("twitter") || combined.includes("slack") || combined.includes("github") || cat.includes("social") || combined.includes("you may know")) {
    return (
      <div className="category-badge cat-social" title="Social & Networking">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      </div>
    );
  }

  // 2. Account & Financial (Billing, BankAlerts, Kotak, Card, Transaction, Payment, Invoice, Declined, Account)
  if (cat.includes("account") || cat.includes("billing") || combined.includes("bill") || combined.includes("card") || combined.includes("transaction") || combined.includes("bank") || combined.includes("kotak") || combined.includes("payment") || combined.includes("declined") || combined.includes("fund")) {
    return (
      <div className="category-badge cat-account" title="Account & Billing">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="5" width="20" height="14" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
        </svg>
      </div>
    );
  }

  // 3. Technical & Engineering (Atlassian, Application, Code, Bug, Technical, Server, System, Form)
  if (cat.includes("tech") || combined.includes("atlassian") || combined.includes("amity") || combined.includes("application") || combined.includes("code") || combined.includes("bug") || combined.includes("system") || combined.includes("server") || combined.includes("form")) {
    return (
      <div className="category-badge cat-technical" title="Technical">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </svg>
      </div>
    );
  }

  // 4. Promotions & Contests (Unstop, Prize, Contest, Cash, Offer, News, Deal, Promo, Sarvgyan)
  if (combined.includes("unstop") || combined.includes("prize") || combined.includes("contest") || combined.includes("cash") || combined.includes("offer") || combined.includes("deal") || combined.includes("promo") || combined.includes("sarvgyan") || cat.includes("promo")) {
    return (
      <div className="category-badge cat-promo" title="Promotions & Contests">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
          <line x1="7" y1="7" x2="7.01" y2="7" />
        </svg>
      </div>
    );
  }

  // 5. Feature & AI (Feature, AI, Automation, Spark, Upgrade, Request)
  if (cat.includes("feature") || combined.includes("feature") || combined.includes("ai ") || combined.includes("ai away") || combined.includes("request")) {
    return (
      <div className="category-badge cat-feature" title="Feature & AI">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      </div>
    );
  }

  // 6. General Support (Standard Customer Conversations)
  return (
    <div className="category-badge cat-general" title="General Email">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
        <polyline points="22,6 12,13 2,6" />
      </svg>
    </div>
  );
}

function formatAssistantLine(line: string) {
  return line
    .replace(/\*\*/g, "")
    .replace(/^[-*]\s+/, "")
    .replace(/^\d+\.\s+/, "")
    .trim();
}

function renderAssistantAnswer(answer: string) {
  return answer
    .split(/\n+/)
    .map(formatAssistantLine)
    .filter(Boolean)
    .map((line, index) => {
      const labelMatch = line.match(/^([^:]{2,42}):\s*(.+)$/);

      if (labelMatch) {
        return (
          <p key={`${line}-${index}`} className="assistant-answer-line">
            <strong>{labelMatch[1]}:</strong> {labelMatch[2]}
          </p>
        );
      }

      return (
        <p key={`${line}-${index}`} className="assistant-answer-line">
          {line}
        </p>
      );
    });
}

function getAssistantSourceLabel(data: {
  source?: string;
  model?: string;
  providerError?: string;
  providerStatus?: {
    configured?: boolean;
  };
}) {
  if (data.source === "agentrouter") {
    return `AgentRouter · ${data.model || "configured model"}`;
  }

  if (data.source !== "local-fallback") {
    return "";
  }

  if (
    data.providerStatus?.configured === false ||
    /not configured|missing|your-agent-router-token/i.test(
      data.providerError || ""
    )
  ) {
    return "Local fallback · missing AgentRouter token";
  }

  return "Local fallback · AgentRouter error";
}

function SidebarLogo() {
  return (
    <img src="/assets/brand-logo.png" alt="SupportHub Logo" style={{ height: "46px", maxWidth: "100%", objectFit: "contain" }} />
  );
}

function NavIcon({ name, isDark = false }: { name: string; isDark?: boolean }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 2,
  };

  if (name === "Dashboard") {
    return (
      <img src={isDark ? "/assets/dashboard_dark.png" : "/assets/dashboard.png"} alt="Dashboard" />
    );
  }

  if (name === "Tickets") {
    return (
      <img src={isDark ? "/assets/tickets_dark.png" : "/assets/tickets.png"} alt="Tickets" />
    );
  }

  if (name === "Gmail Analyzer") {
    return (
      <img src={isDark ? "/assets/gmail_dark.png" : "/assets/gmail.png"} alt="Gmail Analyzer" />
    );
  }

  if (name === "Recycle Bin") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M8 7h8M10 7V5h4v2M6 9l1 10h10l1-10" {...common} />
        <path d="M10 12v4M14 12v4" {...common} />
      </svg>
    );
  }

  if (name === "AI Assistant") {
    return (
      <img src={isDark ? "/assets/assistant_dark.png" : "/assets/assistant.png"} alt="AI Assistant" />
    );
  }

  if (name === "Notifications") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" {...common} />
        <path d="M10 21h4" {...common} />
      </svg>
    );
  }

  if (name === "Settings") {
    return (
      <img src={isDark ? "/assets/settings_dark.png" : "/assets/settings.png"} alt="Settings" />
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="3" {...common} />
      <path d="M12 3v3M12 18v3M4.2 7.5l2.6 1.5M17.2 15l2.6 1.5M19.8 7.5 17.2 9M6.8 15l-2.6 1.5" {...common} />
    </svg>
  );
}

function Workspace() {
  const navigate = useNavigate();

  async function handleLogout() {
    await authClient.signOut();
    navigate("/");
  }

  async function confirmLogout() {
    setShowLogoutConfirm(false);
    await handleLogout();
  }

  const [active, setActive] = useState("Dashboard");

  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("theme") || "light";
  });

  useEffect(() => {
    localStorage.setItem("theme", theme);
    document.documentElement.classList.toggle("dark-theme", theme === "dark");
    document.body.classList.toggle("dark-theme", theme === "dark");
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const [sessionUser, setSessionUser] =
    useState<SessionUser | null>(null);

  const [topbarNotice, setTopbarNotice] =
    useState("");

  const [showLogoutConfirm, setShowLogoutConfirm] =
    useState(false);

  const [tickets, setTickets] =
    useState<Ticket[]>(initialTickets);

  const [gmailMessages, setGmailMessages] =
    useState<Ticket[]>([]);

  const [deletedMessages, setDeletedMessages] =
    useState<Ticket[]>([]);

  const [completedDeadlines, setCompletedDeadlines] =
    useState<string[]>([]);
  const [showNotificationPanel, setShowNotificationPanel] =
    useState(false);
  const [deadlineNotifications, setDeadlineNotifications] =
    useState<Ticket[]>([]);

  const [gmailStatus, setGmailStatus] =
    useState("Checking...");

  const [backendStatus, setBackendStatus] =
    useState("Checking...");

  const [gmailLoading, setGmailLoading] =
    useState(false);

  const [gmailError, setGmailError] =
    useState("");

  const [autoSyncEnabled, setAutoSyncEnabled] =
    useState(true);

  const [lastSyncTime, setLastSyncTime] =
    useState<Date | null>(null);

  const [syncErrors, setSyncErrors] =
    useState<{ message: string; at: Date }[]>([]);

  const [gmailProfileImage, setGmailProfileImage] =
    useState("");

  const [gmailFilter, setGmailFilter] =
    useState("All");

  const [gmailSearch, setGmailSearch] =
    useState("");

  const [showTicketForm, setShowTicketForm] =
    useState(false);

  const [search, setSearch] =
    useState("");

  const [message, setMessage] =
    useState("");

  const [replyDrafts, setReplyDrafts] =
    useState<Record<string, ReplyDraftState>>({});

  const [assistantQuestion, setAssistantQuestion] =
    useState("");

  const [assistantSentQuestion, setAssistantSentQuestion] =
    useState("");

  const [assistantAnswer, setAssistantAnswer] =
    useState("");

  const [assistantSource, setAssistantSource] =
    useState("");

  const [assistantProviderError, setAssistantProviderError] =
    useState("");

  const [assistantLoading, setAssistantLoading] =
    useState(false);

  const [assistantError, setAssistantError] =
    useState("");

  const [newTicket, setNewTicket] =
    useState({
      title: "",
      customer: "",
      priority: "Medium",
      category: "Technical",
    });

  useEffect(() => {
    const hashQuery = window.location.hash.split("?")[1] || "";
    const params = new URLSearchParams(hashQuery);
    const authToken = params.get("auth_token");
    const gmailEmail = params.get("email");

    if (authToken) {
      localStorage.setItem(GMAIL_AUTH_TOKEN_KEY, authToken);
      localStorage.setItem("gmailConnected", "true");

      if (gmailEmail) {
        localStorage.setItem("gmailEmail", gmailEmail);
      }

      window.history.replaceState(null, "", "/#/dashboard");
    }

    checkBackend();
    checkGmail();
    loadSessionUser();
  }, []);

  async function loadSessionUser() {
    const result = await authClient.getSession();
    const user =
      result?.data?.session?.user ||
      result?.data?.user ||
      null;

    setSessionUser(user);
  }

  useEffect(() => {
    if (
      gmailStatus.startsWith("Connected")
    ) {
      loadGmailMessages();
    }
  }, [gmailStatus]);

  useEffect(() => {
    if (!gmailStatus.startsWith("Connected") || !autoSyncEnabled) {
      return;
    }

    const intervalId = window.setInterval(() => {
      loadGmailMessages();
    }, 45000);

    return () => window.clearInterval(intervalId);
  }, [gmailStatus, autoSyncEnabled]);

  async function askAssistant(overrideQuestion?: string) {
    const questionToSubmit = overrideQuestion !== undefined ? overrideQuestion : assistantQuestion;
    if (!questionToSubmit.trim()) {
      return;
    }

    setAssistantSentQuestion(questionToSubmit);
    setAssistantQuestion("");

    const loadingStartedAt = Date.now();
    const minimumLoadingMs = 650;

    try {
      setAssistantLoading(true);
      setAssistantError("");
      setAssistantAnswer("");
      setAssistantSource("");
      setAssistantProviderError("");

      const response = await fetch(
        `${API}/api/assistant`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            ...getGmailAuthHeaders(),
          },
          body: JSON.stringify({
            question: questionToSubmit.trim(),
          }),
        }
      );

      const text = await response.text();

      console.log("Gmail response:", response.status, text);

      const data = JSON.parse(text);

      if (!response.ok) {
        throw new Error(
          data.error || "AI Assistant request failed"
        );
      }

      setAssistantAnswer(
        data.answer || "No answer received."
      );
      setAssistantProviderError(data.providerError || "");
      setAssistantSource(getAssistantSourceLabel(data));
    } catch (error) {
      console.error("AI Assistant error:", error);

      setAssistantError(
        error instanceof Error
          ? error.message
          : "AI Assistant failed"
      );
    } finally {
      const elapsed = Date.now() - loadingStartedAt;
      const remaining = minimumLoadingMs - elapsed;

      if (remaining > 0) {
        await new Promise((resolve) => setTimeout(resolve, remaining));
      }

      setAssistantLoading(false);
    }
  }
  async function checkBackend() {
    try {
      const response = await fetch(`${API}/`);

      if (response.ok) {
        setBackendStatus("Online");
      } else {
        setBackendStatus("Offline");
      }
    } catch {
      setBackendStatus("Offline");
    }
  }

  async function checkGmail() {
    try {
      const response = await fetch(
        `${API}/api/gmail/status`,
        {
          credentials: "include",
          headers: getGmailAuthHeaders(),
        }
      );

      const text = await response.text();

      console.log("Gmail response:", response.status, text);

      const data = JSON.parse(text);

      if (
        response.status === 401 ||
        data.error === "Not authenticated"
      ) {
        setGmailStatus("Not connected");
        setGmailProfileImage("");
        return;
      }

      if (data.connected) {
        setGmailStatus(
          data.email
            ? `Connected: ${data.email}`
            : "Connected"
        );
        setGmailProfileImage(data.picture || "");

        localStorage.setItem(
          "gmailConnected",
          "true"
        );

        if (data.email) {
          localStorage.setItem(
            "gmailEmail",
            data.email
          );
        }
      } else {
        setGmailStatus("Not connected");
        setGmailProfileImage("");
      }
    } catch (error) {
      console.error(
        "Gmail status error:",
        error
      );

      setGmailStatus("Unavailable");
      setGmailProfileImage("");
    }
  }

  async function loadGmailMessages() {
    try {
      setGmailLoading(true);
      setGmailError("");

      const response = await fetch(
        `${API}/api/messages`,
        {
          credentials: "include",
          headers: getGmailAuthHeaders(),
        }
      );

      const text = await response.text();

      console.log("Gmail response:", response.status, text);

      const data = JSON.parse(text);

      if (response.status === 401) {
        setGmailStatus("Not connected");
        setGmailMessages([]);
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Failed to load Gmail messages"
        );
      }

      const messages = Array.isArray(data)
        ? data
        : Array.isArray(data.messages)
        ? data.messages
        : [];

      setGmailMessages(messages);

      const deadlineItems = messages.filter(
        (mail: Ticket) =>
          mail.deadlineStatus &&
          mail.deadlineStatus !== "None"
      );

      setDeadlineNotifications(deadlineItems);

      await requestNotificationPermission();

      deadlineItems.forEach((ticket: Ticket) => {
        sendSystemDeadlineNotification(ticket);
      });
      await loadDeletedMessages();

      /*
       * Also use the Gmail messages as dashboard
       * tickets so the dashboard reflects real data.
       */
      if (messages.length > 0) {
        setTickets(messages);
      }

      setLastSyncTime(new Date());
    } catch (error) {
      console.error(
        "Failed to load Gmail messages:",
        error
      );

      const errorMessage =
        error instanceof Error
          ? error.message
          : "Failed to load Gmail messages";

      setGmailError(errorMessage);
      setSyncErrors((prev) => [{ message: errorMessage, at: new Date() }, ...prev].slice(0, 5));
    } finally {
      setGmailLoading(false);
    }
  }

  async function loadDeletedMessages() {
    try {
      const response = await fetch(
        `${API}/api/messages/trash`,
        {
          credentials: "include",
          headers: getGmailAuthHeaders(),
        }
      );

      const text = await response.text();

      console.log("Gmail response:", response.status, text);

      const data = JSON.parse(text);

      if (response.status === 401) {
        setDeletedMessages([]);
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Failed to load recycle bin"
        );
      }

      setDeletedMessages(
        Array.isArray(data) ? data : []
      );
    } catch (error) {
      console.error(
        "Failed to load recycle bin:",
        error
      );
    }
  }

  async function moveGmailToTrash(
    mail: Ticket
  ) {
    const id = ticketId(mail);

    if (!id) {
      return;
    }

    const confirmed = window.confirm(
      "Move this email to the recycle bin? It will be kept for 30 days before permanent deletion."
    );

    if (!confirmed) {
      return;
    }

    try {
      setGmailLoading(true);
      setGmailError("");

      const response = await fetch(
        `${API}/api/messages/${encodeURIComponent(
          id
        )}`,
        {
          method: "DELETE",
          credentials: "include",
          headers: getGmailAuthHeaders(),
        }
      );

      const text = await response.text();

      console.log("Gmail response:", response.status, text);

      const data = JSON.parse(text);

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Failed to move email to recycle bin"
        );
      }

      setGmailMessages((previous) =>
        previous.filter(
          (item) => ticketId(item) !== id
        )
      );

      setTickets((previous) =>
        previous.filter(
          (item) => ticketId(item) !== id
        )
      );

      await loadDeletedMessages();
    } catch (error) {
      setGmailError(
        error instanceof Error
          ? error.message
          : "Failed to move email to recycle bin"
      );
    } finally {
      setGmailLoading(false);
    }
  }

  async function clearGmailMessages() {
    if (gmailMessages.length === 0) {
      return;
    }

    const confirmed = window.confirm(
      `Move all ${gmailMessages.length} analyzed emails to the recycle bin? They will be kept for 30 days.`
    );

    if (!confirmed) {
      return;
    }

    try {
      setGmailLoading(true);
      setGmailError("");

      const response = await fetch(
        `${API}/api/messages`,
        {
          method: "DELETE",
          credentials: "include",
          headers: getGmailAuthHeaders(),
        }
      );

      const text = await response.text();

      console.log("Gmail response:", response.status, text);

      const data = JSON.parse(text);

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Failed to clear analyzed emails"
        );
      }

      setGmailMessages([]);
      setTickets([]);
      await loadDeletedMessages();
    } catch (error) {
      setGmailError(
        error instanceof Error
          ? error.message
          : "Failed to clear analyzed emails"
      );
    } finally {
      setGmailLoading(false);
    }
  }

  async function restoreGmailMessage(
    mail: Ticket
  ) {
    const id = ticketId(mail);

    if (!id) {
      return;
    }

    try {
      setGmailLoading(true);
      setGmailError("");

      const response = await fetch(
        `${API}/api/messages/${encodeURIComponent(
          id
        )}/restore`,
        {
          method: "POST",
          credentials: "include",
          headers: getGmailAuthHeaders(),
        }
      );

      const text = await response.text();

      console.log("Gmail response:", response.status, text);

      const data = JSON.parse(text);

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Failed to restore email"
        );
      }

      await loadGmailMessages();
      await loadDeletedMessages();
    } catch (error) {
      setGmailError(
        error instanceof Error
          ? error.message
          : "Failed to restore email"
      );
    } finally {
      setGmailLoading(false);
    }
  }

  async function permanentlyDeleteGmailMessage(
    mail: Ticket
  ) {
    const id = ticketId(mail);

    if (!id) {
      return;
    }

    const confirmed = window.confirm(
      "Permanently delete this email from the dashboard? This cannot be undone."
    );

    if (!confirmed) {
      return;
    }

    try {
      setGmailLoading(true);
      setGmailError("");

      const response = await fetch(
        `${API}/api/messages/${encodeURIComponent(
          id
        )}/permanent`,
        {
          method: "DELETE",
          credentials: "include",
          headers: getGmailAuthHeaders(),
        }
      );

      const text = await response.text();

      console.log("Gmail response:", response.status, text);

      const data = JSON.parse(text);

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Failed to permanently delete email"
        );
      }

      await loadDeletedMessages();
    } catch (error) {
      setGmailError(
        error instanceof Error
          ? error.message
          : "Failed to permanently delete email"
      );
    } finally {
      setGmailLoading(false);
    }
  }

  function updateTicketEverywhere(updatedTicket: Ticket) {
    const id = ticketId(updatedTicket);

    if (!id) {
      return;
    }

    const mergeTicket = (ticket: Ticket) =>
      ticketId(ticket) === id
        ? {
            ...ticket,
            ...updatedTicket,
          }
        : ticket;

    setTickets((previous) =>
      previous.map(mergeTicket)
    );

    setGmailMessages((previous) =>
      previous.map(mergeTicket)
    );
  }

  function closeReplyDraft(ticket: Ticket) {
    const id = ticketId(ticket);

    if (!id) {
      return;
    }

    setReplyDrafts((previous) => {
      const next = { ...previous };
      delete next[id];
      return next;
    });
  }

  async function draftTicketReply(ticket: Ticket) {
    const id = ticketId(ticket);

    if (!id) {
      return;
    }

    setReplyDrafts((previous) => ({
      ...previous,
      [id]: {
        draft: previous[id]?.draft || ticket.replyDraft || "",
        source: "",
        loading: true,
        sending: false,
        error: "",
        success: "",
      },
    }));

    try {
      const response = await fetch(
        `${API}/api/messages/${encodeURIComponent(id)}/draft-reply`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            ...getGmailAuthHeaders(),
          },
        }
      );

      const text = await response.text();

      console.log("Gmail response:", response.status, text);

      const data = JSON.parse(text);

      if (!response.ok) {
        throw new Error(
          data.error || "Failed to generate reply draft"
        );
      }

      if (data.message) {
        updateTicketEverywhere(data.message);
      }

      setReplyDrafts((previous) => ({
        ...previous,
        [id]: {
          draft: data.draft || "",
          source: data.source || "agentrouter",
          loading: false,
          sending: false,
          error:
            data.source === "fallback" && data.providerError
              ? `AgentRouter error: ${data.providerError}`
              : "",
          success: "",
        },
      }));
    } catch (error) {
      setReplyDrafts((previous) => ({
        ...previous,
        [id]: {
          draft: previous[id]?.draft || "",
          source: previous[id]?.source || "",
          loading: false,
          sending: false,
          error:
            error instanceof Error
              ? error.message
              : "Failed to generate reply draft",
          success: "",
        },
      }));
    }
  }

  function editReplyDraft(ticket: Ticket, draft: string) {
    const id = ticketId(ticket);

    if (!id) {
      return;
    }

    setReplyDrafts((previous) => ({
      ...previous,
      [id]: {
        draft,
        source: previous[id]?.source || "",
        loading: false,
        sending: false,
        error: "",
        success: previous[id]?.success || "",
      },
    }));
  }

  async function sendTicketReply(ticket: Ticket) {
    const id = ticketId(ticket);
    const state = id ? replyDrafts[id] : undefined;
    const replyBody = state?.draft?.trim() || "";

    if (!id || !replyBody) {
      return;
    }

    setReplyDrafts((previous) => ({
      ...previous,
      [id]: {
        ...(previous[id] || {
          draft: replyBody,
          source: "",
          loading: false,
          error: "",
          success: "",
        }),
        draft: replyBody,
        sending: true,
        error: "",
      },
    }));

    try {
      const response = await fetch(
        `${API}/api/messages/${encodeURIComponent(id)}/send-reply`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            ...getGmailAuthHeaders(),
          },
          body: JSON.stringify({
            replyBody,
          }),
        }
      );

      const text = await response.text();

      console.log("Gmail response:", response.status, text);

      const data = JSON.parse(text);

      if (!response.ok) {
        throw new Error(
          data.error || "Failed to send reply"
        );
      }

      if (data.message) {
        updateTicketEverywhere(data.message);
      }

      setReplyDrafts((previous) => ({
        ...previous,
        [id]: {
          draft: replyBody,
          source: previous[id]?.source || "",
          loading: false,
          sending: false,
          error: "",
          success: "Reply sent and ticket marked resolved.",
        },
      }));
    } catch (error) {
      setReplyDrafts((previous) => ({
        ...previous,
        [id]: {
          ...(previous[id] || {
            draft: replyBody,
            source: "",
            loading: false,
            success: "",
          }),
          sending: false,
          error:
            error instanceof Error
              ? error.message
              : "Failed to send reply",
        },
      }));
    }
  }

  async function analyzeGmail() {
    try {
      setGmailLoading(true);
      setGmailError("");

      setGmailStatus(
        "Analyzing Gmail..."
      );

      const response = await fetch(
        `${API}/api/messages/fetch`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type":
              "application/json",
            ...getGmailAuthHeaders(),
          },
        }
      );

      const text = await response.text();

      console.log("Gmail response:", response.status, text);

      const data = JSON.parse(text);

      if (!response.ok) {
        throw new Error(
          data.error ||
            "Failed to analyze Gmail"
        );
      }

      console.log(
        "Gmail analysis result:",
        data
      );

      await loadGmailMessages();

      setGmailStatus(
        `Connected · ${data.count || 0} emails analyzed`
      );
    } catch (error) {
      console.error(
        "Gmail analysis error:",
        error
      );

      setGmailError(
        error instanceof Error
          ? error.message
          : "Gmail analysis failed"
      );

      setGmailStatus(
        "Gmail analysis failed"
      );
    } finally {
      setGmailLoading(false);
    }
  }

async function connectGmail() {
    const supportToken = localStorage.getItem("supportAuthToken");

    if (!supportToken) {
      alert("Please sign in to SupportHub first.");
      return;
    }

    try {
      const redirect = `${window.location.origin}/#/dashboard`;

      const response = await fetch(`${API}/auth/google`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${supportToken}`,
        },
        body: JSON.stringify({ redirect }),
      });

      const data = await response.json();

      if (!response.ok || !data.url) {
        throw new Error(data.error || "Unable to connect Gmail.");
      }

      window.location.href = data.url;
    } catch (error: any) {
      console.error("Gmail connection error:", error);
      alert(error?.message || "Unable to connect Gmail. Please try again.");
    }
  }

  function createTicket(
    e: React.FormEvent
  ) {
    e.preventDefault();

    if (
      !newTicket.title ||
      !newTicket.customer
    ) {
      setMessage(
        "Please enter ticket title and customer name."
      );
      return;
    }

    const ticket: Ticket = {
      _id: Date.now().toString(),
      subject: newTicket.title,
      sender: newTicket.customer,
      category: newTicket.category,
      priority: newTicket.priority,
      status: "Open",
      sentiment: "Neutral",
      summary:
        "Manually created support ticket.",
    };

    setTickets((previous) => [
      ticket,
      ...previous,
    ]);

    setNewTicket({
      title: "",
      customer: "",
      priority: "Medium",
      category: "Technical",
    });

    setShowTicketForm(false);

    setMessage(
      "Ticket created successfully."
    );
  }

  const filteredTickets = useMemo(() => {
    const value =
      search.toLowerCase();

    return tickets.filter((ticket) =>
      `
        ${ticket.subject || ""}
        ${ticket.sender || ""}
        ${ticket.category || ""}
        ${ticket.summary || ""}
      `
        .toLowerCase()
        .includes(value)
    );
  }, [tickets, search]);

  const filteredGmailMessages =
    useMemo(() => {
      const searchValue =
        gmailSearch.toLowerCase();

      return gmailMessages.filter(
        (mail: Ticket) => {
          const priority =
            mail.priority || "Medium";

          const matchesPriority =
            gmailFilter === "All" ||
            priority === gmailFilter ||
            (
              gmailFilter === "High" &&
              priority === "Urgent"
            );

          const searchableText = `
            ${mail.sender || ""}
            ${mail.subject || ""}
            ${mail.summary || ""}
            ${mail.category || ""}
            ${mail.sentiment || ""}
          `.toLowerCase();

          const matchesSearch =
            searchableText.includes(
              searchValue
            );

          return (
            matchesPriority &&
            matchesSearch
          );
        }
      );
    }, [
      gmailMessages,
      gmailFilter,
      gmailSearch,
    ]);

  const totalGmail =
    gmailMessages.length;

  const highGmail =
    gmailMessages.filter(
      (mail: Ticket) =>
        mail.priority === "High" ||
        mail.priority === "Urgent"
    ).length;

  const mediumGmail =
    gmailMessages.filter(
      (mail: Ticket) =>
        mail.priority === "Medium"
    ).length;

  const lowGmail =
    gmailMessages.filter(
      (mail: Ticket) =>
        mail.priority === "Low"
    ).length;

  const openCount =
    tickets.filter(
      (ticket) =>
        ticket.status !== "Resolved"
    ).length;

  const resolvedCount =
    tickets.filter(
      (ticket) =>
        ticket.status === "Resolved"
    ).length;

  const highCount =
    tickets.filter(
      (ticket) =>
        ticket.priority === "High" ||
        ticket.priority === "Urgent"
    ).length;

  const resolvedRate =
    percentOf(resolvedCount, tickets.length);

  const openCategories = [
    "Technical",
    "Account",
    "Billing",
    "Finance",
    "Personal",
    "Security",
    "General",
  ];
  const trendBars = openCategories.map((cat) => {
    const count = tickets.filter((t) => t.category === cat).length;
    return Math.max(18, Math.min(95, Math.round((count / Math.max(tickets.length, 1)) * 100)));
  });

  const totalRate =
    percentOf(openCount, Math.max(tickets.length, 1));

  function escalationRisk(ticket: Ticket): "High" | "Medium" | "Low" {
    if (ticket.escalationRisk === "High" || ticket.escalationRisk === "Medium" || ticket.escalationRisk === "Low") {
      return ticket.escalationRisk;
    }
    // Fallback heuristic only used if the backend hasn't analyzed this ticket yet
    const isUrgentPriority = ticket.priority === "High" || ticket.priority === "Urgent";
    const isNegative = ticket.sentiment === "Negative";
    const isPastDeadline = ticket.deadlineStatus === "Overdue" || ticket.deadlineStatus === "Due Soon";
    const score = [isUrgentPriority, isNegative, isPastDeadline].filter(Boolean).length;
    if (score >= 2) return "High";
    if (score === 1) return "Medium";
    return "Low";
  }

  function ticketIntent(ticket: Ticket): string {
    const text = `${ticket.subject || ""} ${ticket.summary || ""}`.toLowerCase();
    if (text.includes("refund") || text.includes("charge") || text.includes("bill")) return "Billing dispute";
    if (text.includes("cancel")) return "Cancellation";
    if (text.includes("bug") || text.includes("error") || text.includes("not working") || text.includes("broken")) return "Bug report";
    if (text.includes("password") || text.includes("login") || text.includes("access")) return "Account access";
    if (text.includes("thank") || text.includes("great") || text.includes("love")) return "Positive feedback";
    if (text.includes("?") || text.includes("how do") || text.includes("how to")) return "How-to question";
    return "General inquiry";
  }

  const negativeSentimentCount = tickets.filter((t) => t.sentiment === "Negative").length;

  const escalationRiskCounts = tickets.reduce(
    (acc, t) => {
      const risk = escalationRisk(t);
      acc[risk] += 1;
      return acc;
    },
    { High: 0, Medium: 0, Low: 0 } as Record<"High" | "Medium" | "Low", number>
  );

  const aiInsights = [
    {
      key: "sentiment",
      label: "Negative sentiment",
      value: negativeSentimentCount,
      detail: negativeSentimentCount > 0
        ? `${negativeSentimentCount} ticket${negativeSentimentCount === 1 ? "" : "s"} may need a careful tone`
        : "Customer sentiment looks healthy",
    },
    {
      key: "escalation",
      label: "High escalation risk",
      value: escalationRiskCounts.High,
      detail: escalationRiskCounts.High > 0
        ? "Review these before they slip"
        : "Nothing at high risk right now",
    },
    {
      key: "topCategory",
      label: "Most common topic",
      value: openCategories.reduce(
        (top, cat) =>
          tickets.filter((t) => t.category === cat).length >
          tickets.filter((t) => t.category === top).length
            ? cat
            : top,
        openCategories[0]
      ),
      detail: "Based on tickets received",
    },
  ];

  const upcomingDeadlineTickets = tickets
    .filter((t) => t.deadline && t.status !== "Resolved")
    .sort((a, b) => new Date(a.deadline || 0).getTime() - new Date(b.deadline || 0).getTime())
    .slice(0, 4);

  // Flatten every AI-created calendar event across all tickets - a single
  // ticket can carry more than one event (e.g. a meeting AND a follow-up),
  // stored in calendarEvents[]. Older/legacy tickets that only ever got a
  // single primary calendar event fall back to their top-level fields.
  type CalendarEventEntry = {
    ticket: Ticket;
    type: string;
    title: string;
    status: string;
    link?: string | null;
    error?: string;
    createdAt?: string | null;
  };

  const allCalendarEvents: CalendarEventEntry[] = tickets.flatMap((t) => {
    if (t.calendarEvents && t.calendarEvents.length > 0) {
      return t.calendarEvents.map((event) => ({
        ticket: t,
        type: event.type || "Deadline",
        title: event.title || t.subject || "Untitled ticket",
        status: event.calendarEventStatus || "None",
        link: event.calendarEventLink,
        error: event.calendarEventError,
        createdAt: event.calendarEventCreatedAt,
      }));
    }

    if (t.calendarEventId || t.calendarEventStatus === "Failed") {
      return [
        {
          ticket: t,
          type: t.calendarEventType || "Deadline",
          title: t.subject || "Untitled ticket",
          status: t.calendarEventStatus || "None",
          link: t.calendarEventLink,
          error: t.calendarEventError,
          createdAt: t.calendarEventCreatedAt,
        },
      ];
    }

    return [];
  });

  const scheduledCalendarEvents = allCalendarEvents
    .filter((event) => event.status === "Scheduled")
    .sort(
      (a, b) =>
        new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );

  const failedCalendarEvents = allCalendarEvents.filter(
    (event) => event.status === "Failed"
  );

  const calendarEventTickets = scheduledCalendarEvents;
  const calendarFailedCount = failedCalendarEvents.length;

  const calendarEventCountsByType = scheduledCalendarEvents.reduce(
    (acc, event) => {
      acc[event.type] = (acc[event.type] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  const aiActionItems = tickets
    .filter((t) => t.status !== "Resolved" && (t.replyDraft || escalationRisk(t) !== "Low"))
    .slice(0, 4)
    .map((t) => ({
      ticket: t,
      action: t.replyDraft
        ? "Reply drafted — ready to review"
        : escalationRisk(t) === "High"
        ? "Suggested: escalate to a senior agent"
        : "Suggested: send a status update",
    }));

  const pendingFollowUps = tickets
    .filter((t) => t.status !== "Resolved" && !t.replySentAt)
    .slice(0, 4);

  const highPriorityNotifications = tickets
    .filter((t) => t.status !== "Resolved" && (t.priority === "High" || t.priority === "Urgent"))
    .slice(0, 4);

  const dashboardStats = [
    {
      key: "total",
      label: "TOTAL TICKETS",
      value: tickets.length,
      detail: `${Math.max(0, tickets.length - resolvedCount)} active right now`,
      tone: "green",
      chart: "ring",
      progress: totalRate,
    },
    {
      key: "open",
      label: "OPEN",
      value: openCount,
      detail: "View all open tickets",
      tone: "line",
      chart: "trend",
      trendBars: trendBars,
      progress: percentOf(openCount, Math.max(tickets.length, 1)),
    },
    {
      key: "high",
      label: "HIGH PRIORITY",
      value: highCount,
      detail: highCount > 0 ? "Needs attention" : "All clear",
      tone: "danger",
      chart: "alert",
      progress: percentOf(highCount, Math.max(tickets.length, 1)),
    },
    {
      key: "resolved",
      label: "RESOLVED",
      value: resolvedCount,
      detail: `${resolvedRate}% resolution rate`,
      tone: "muted",
      chart: "ring",
      progress: resolvedRate,
    },
  ];

  const displayName =
    formatDisplayName(sessionUser);

  const userInitials =
    getInitials(sessionUser);

  const profileImage =
    getProfileImage(sessionUser, gmailProfileImage);

  const greeting =
    getGreeting();

  const pendingDeadlineNotifications = deadlineNotifications.filter(
    (ticket) => !completedDeadlines.includes(ticket._id || "")
  );

  const totalNotificationCount =
    pendingDeadlineNotifications.length + aiActionItems.length + pendingFollowUps.length + highPriorityNotifications.length;

  function completeDeadline(ticketId: string) {
    setCompletedDeadlines((prev) => [
      ...prev,
      ticketId
    ]);

    setTopbarNotice(
      "Deadline marked completed"
    );
}


function snoozeDeadline(ticket: Ticket) {

    setTopbarNotice(
      `Reminder snoozed for ${ticket.subject || "ticket"}`
    );

}


function aiUpdateStatus(ticket: Ticket) {

    setTopbarNotice(
      `AI monitoring replies for ${ticket.subject || "ticket"}`
    );

}
function showAlerts() {
    setShowNotificationPanel(
      !showNotificationPanel
    );

    setActive("Dashboard");
  }

  function openHelp() {
    setActive("AI Assistant");
    setTopbarNotice(
      "Help opened: ask the AI Assistant about response patterns and support workflow notes."
    );
  }

  function openProfileSettings() {
    setActive("Settings");
    setTopbarNotice(
      `Showing account settings for ${displayName}.`
    );
  }

  const navigation = [
    {
      name: "Dashboard",
      icon: "DB",
    },
    {
      name: "Tickets",
      icon: "TK",
    },
    {
      name: "Gmail Analyzer",
      icon: "GM",
    },
    {
      name: "AI Assistant",
      icon: "AI",
    },
    {
      name: "Settings",
      icon: "ST",
    },
  ];

  const activeNavName =
    active === "Recycle Bin" ? "Gmail Analyzer" : active;

  const activeIndex = Math.max(
    0,
    navigation.findIndex((item) => item.name === activeNavName)
  );

  return (
    <div className="app">

      {/* SIDEBAR */}

      <aside className="sidebar">

        <div className="brand" style={{ padding: "10px 15px 30px" }}>
          <SidebarLogo />
        </div>

        <nav style={{ "--active-index": activeIndex } as CSSProperties}>
          <span className="nav-active-indicator" aria-hidden="true" />

          {navigation.map((item) => (
            <button
              key={item.name}
              type="button"
              className={`nav-item${activeNavName === item.name ? " active" : ""}`}
              onClick={() => setActive(item.name)}
              aria-current={activeNavName === item.name ? "page" : undefined}
            >
              <span className="nav-icon">
                <NavIcon name={item.name} isDark={theme === "dark"} />
              </span>
              <span>{item.name}</span>
            </button>
          ))}
        </nav>

      </aside>

      {/* MAIN */}

      <main className={`main${active === "Dashboard" ? " dashboard-main" : ""}`}>

        <header className="topbar">

          {active === "AI Assistant" ? (
            <div className="assistant-topbar-title">
              <h1>AI Assistant</h1>
              <p>Your intelligent support companion</p>
            </div>
          ) : (
            <div>
              <span className="breadcrumb">
                Workspace /
              </span>

              <strong>
                {active}
              </strong>
            </div>
          )}

          <div className="top-actions">

            <button
              className={`icon-button notification-button${totalNotificationCount > 0 ? " has-badge" : ""}`}
              title="Notifications"
              aria-label="Notifications"
              type="button"
              onClick={showAlerts}
            >
              <NavIcon name="Notifications" />
              {totalNotificationCount > 0 && <span className="notification-badge-dot" />}
            </button>

            <button
              className="help-button"
              type="button"
              onClick={openHelp}
            >
              Help
            </button>

            {active === "AI Assistant" ? (
              <div className="profile-dropdown-trigger" onClick={openProfileSettings}>
                <button
                  className="profile-button"
                  type="button"
                  title={`Account settings for ${displayName}`}
                >
                  {profileImage ? (
                    <img src={profileImage} alt="" />
                  ) : (
                    userInitials
                  )}
                </button>
                <svg className="chevron-down-icon" viewBox="0 0 24 24" width="16" height="16">
                  <path fill="currentColor" d="M7 10l5 5 5-5H7z"/>
                </svg>
              </div>
            ) : (
              <button
                className="profile-button"
                type="button"
                title={`Account settings for ${displayName}`}
                onClick={openProfileSettings}
              >
                {profileImage ? (
                  <img src={profileImage} alt="" />
                ) : (
                  userInitials
                )}
              </button>
            )}

            {active !== "AI Assistant" && (
              <button
                onClick={() => setShowLogoutConfirm(true)}
                className="logout-btn topbar-logout"
                type="button"
              >
                Log out
              </button>
            )}

          </div>

          {showNotificationPanel && (
            <div className="notification-center-popover">
              <div className="notification-center">
                <div className="notification-center-header">
                  <h2>Notifications</h2>
                  <button
                    type="button"
                    className="notification-close"
                    onClick={() => setShowNotificationPanel(false)}
                  >
                    Close
                  </button>
                </div>

                <div className="notification-section">
                  <p className="notification-section-title">Deadline alerts</p>
                  {pendingDeadlineNotifications.length === 0 ? (
                    <div className="notification-empty compact">
                      <p>No deadline alerts right now.</p>
                    </div>
                  ) : (
                    pendingDeadlineNotifications.map((ticket) => (
                      <div className="notification-item" key={`deadline-${ticket._id}`}>
                        <strong>{ticket.subject || "Untitled ticket"}</strong>
                        <p>{ticket.deadlineReason || ticket.deadlineStatus}</p>
                        <button
                          type="button"
                          className="notification-close"
                          onClick={() => ticket._id && completeDeadline(ticket._id)}
                        >
                          Mark done
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="notification-section">
                  <p className="notification-section-title">High priority tickets</p>
                  {highPriorityNotifications.length === 0 ? (
                    <div className="notification-empty compact">
                      <p>No high priority tickets.</p>
                    </div>
                  ) : (
                    highPriorityNotifications.map((ticket) => (
                      <div className="notification-item" key={`priority-${ticket._id}`}>
                        <strong>{ticket.subject || "Untitled ticket"}</strong>
                        <p>{ticket.priority} priority — {ticket.sender || "Unknown sender"}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="notification-section">
                  <p className="notification-section-title">AI actions</p>
                  {aiActionItems.length === 0 ? (
                    <div className="notification-empty compact">
                      <p>No AI actions pending.</p>
                    </div>
                  ) : (
                    aiActionItems.map(({ ticket, action }) => (
                      <div className="notification-item" key={`action-${ticket._id}`}>
                        <strong>{ticket.subject || "Untitled ticket"}</strong>
                        <p>{action}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="notification-section">
                  <p className="notification-section-title">Pending follow-ups</p>
                  {pendingFollowUps.length === 0 ? (
                    <div className="notification-empty compact">
                      <p>No pending follow-ups.</p>
                    </div>
                  ) : (
                    pendingFollowUps.map((ticket) => (
                      <div className="notification-item" key={`followup-${ticket._id}`}>
                        <strong>{ticket.subject || "Untitled ticket"}</strong>
                        <p>{ticket.sender || "Unknown sender"} is waiting on a reply</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

        </header>

        <section className="content">
          {topbarNotice && (
            <div className="alert topbar-notice">
              <span>{topbarNotice}</span>
              <button
                type="button"
                onClick={() => setTopbarNotice("")}
                aria-label="Dismiss notice"
              >
                Dismiss
              </button>
            </div>
          )}

          <div key={active} className="workspace-view-transition">

          {/* DASHBOARD */}

          {active === "Dashboard" && (
            <div className="dashboard-home">
              <div className="dashboard-hero-row">
                <div className="dashboard-greeting">
                  <div className="dashboard-avatar">
                    {profileImage ? (
                      <img src={profileImage} alt="" />
                    ) : (
                      userInitials.slice(0, 1)
                    )}
                  </div>

                  <div>
                    <h1>
                      {greeting}, {displayName}!
                    </h1>
                    <p>
                      Here's what's happening with your support operations today.
                    </p>
                  </div>
                </div>

                <div className="dashboard-hero-actions">
                  <div className="dashboard-top-actions">
                    <button
                      className={`icon-button notification-button${totalNotificationCount > 0 ? " has-badge" : ""}`}
                      title="Notifications"
                      aria-label="Notifications"
                      type="button"
                      onClick={showAlerts}
                    >
                      <NavIcon name="Notifications" />
                      {totalNotificationCount > 0 && <span className="notification-badge-dot" />}
                    </button>

                    <button
                      className="profile-button"
                      type="button"
                      title={`Account settings for ${displayName}`}
                      onClick={openProfileSettings}
                    >
                      {profileImage ? (
                        <img src={profileImage} alt="" />
                      ) : (
                        userInitials
                      )}
                    </button>

                    <button
                      className="icon-button dashboard-menu-button"
                      type="button"
                      aria-label="More options"
                      title="More options"
                      onClick={openProfileSettings}
                    >
                      <span aria-hidden="true"></span>
                    </button>
                  </div>

                  <button
                    className="primary-button dashboard-open-gmail"
                    onClick={() => setActive("Gmail Analyzer")}
                  >
                    Open Gmail <span aria-hidden="true"></span>
                  </button>
                </div>
              </div>

              <div className="dashboard-stat-grid">
                {dashboardStats.map((stat) => (
                  <article
                    className={`dashboard-stat-card stat-${stat.tone}`}
                    style={{ "--stat-progress": stat.progress } as CSSProperties}
                    key={stat.key}
                  >
                    <div>
                      <p className="dashboard-stat-label">{stat.label}</p>
                      <strong>{stat.value}</strong>
                      <span>{stat.detail}</span>
                    </div>

                    <div className={`dashboard-stat-visual visual-${stat.chart}`} aria-hidden="true">
                      {stat.chart === "ring" && (
                        <div className="metric-ring">
                          <span>{stat.key === "resolved" ? `${stat.progress}%` : stat.value}</span>
                        </div>
                      )}

                      {stat.chart === "trend" && (
                        <div className="metric-trend">
                          {(stat.trendBars || [24, 42, 34, 62, 48]).map((h, i) => (
                            <span key={i} style={{ "--bar-height": `${h}%`, animationDelay: `${i * 0.1}s` } as CSSProperties} />
                          ))}
                        </div>
                      )}

                      {stat.chart === "alert" && (
                        <div className="metric-alert">
                          <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
                            <line x1="12" y1="9" x2="12" y2="13" />
                            <line x1="12" y1="17" x2="12.01" y2="17" />
                          </svg>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>

              <div className="dashboard-work-grid">
                <section className="dashboard-card dashboard-recent-card">
                  <div className="dashboard-card-heading">
                    <div>
                      <h2>Recent Tickets</h2>
                      <p>Latest support conversations.</p>
                    </div>

                    <button
                      className="text-button dashboard-view-all"
                      onClick={() => setActive("Tickets")}
                    >
                      View all <span aria-hidden="true"></span>
                    </button>
                  </div>

                  <div className="dashboard-ticket-list">
                    {filteredTickets.slice(0, 3).map((ticket) => (
                      <article className="dashboard-ticket-row" key={ticketId(ticket)}>
                        <CategoryIcon category={ticket.category} subject={ticket.subject} sender={ticket.sender} />

                        <div className="dashboard-ticket-copy">
                          <h3>{ticket.subject || "Untitled conversation"}</h3>
                          <p>{ticket.sender || "Unknown sender"}</p>
                          <span>
                            {ticket.receivedAt
                              ? new Date(ticket.receivedAt).toLocaleTimeString([], {
                                  hour: "numeric",
                                  minute: "2-digit",
                                })
                              : "Just now"}{" "}
                            · {ticket.category || "General"}
                          </span>
                        </div>

                        <div className="dashboard-ticket-badges">
                          <span className={priorityClass(ticket.priority)}>
                            {ticket.priority || "Medium"}
                          </span>
                          <span className="badge badge-green">
                            {ticket.status || "Open"}
                          </span>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>

                <section className="dashboard-side-stack">
                  <article className="dashboard-card dashboard-side-card">
                    <div className="dashboard-side-heading">
                      <div className="gmail-logo">
                        <NavIcon name="Gmail Analyzer" />
                      </div>

                      <div>
                        <h2>Gmail Analyzer</h2>
                        <p>Analyze customer emails with AI</p>
                      </div>
                    </div>

                    <div className="dashboard-connection">
                      <span className={gmailStatus.startsWith("Connected") ? "green-dot" : "orange-dot"}></span>
                      <span>
                        {gmailStatus.startsWith("Connected") ? "Connected:" : "Status:"}
                      </span>
                      <strong>{gmailStatus.replace("Connected: ", "")}</strong>
                    </div>

                    <div className="dashboard-mini-chart" aria-hidden="true">
                      <div className="mini-ring"></div>
                      <div className="mini-bars">
                        <span></span>
                        <span></span>
                        <span></span>
                        <span></span>
                        <span></span>
                      </div>
                    </div>

                    <button
                      className="primary-button full"
                      onClick={() => setActive("Gmail Analyzer")}
                    >
                      Open Gmail Analyzer <span aria-hidden="true"></span>
                    </button>
                  </article>

                  <article className="dashboard-card dashboard-side-card dashboard-autosync-card">
                    <div className="dashboard-side-heading">
                      <div className="gmail-logo">
                        <NavIcon name="Gmail Analyzer" />
                      </div>
                      <div>
                        <h2>Gmail Auto Sync</h2>
                        <p>{gmailStatus.startsWith("Connected") ? gmailStatus.replace("Connected: ", "") : "Not connected"}</p>
                      </div>
                    </div>

                    <div className="autosync-status-list">
                      <div className="autosync-status-row">
                        <span>Sync</span>
                        <strong className={autoSyncEnabled ? "text-success" : "text-muted"}>
                          {autoSyncEnabled ? "ON" : "OFF"}
                        </strong>
                      </div>
                      <div className="autosync-status-row">
                        <span>Last sync</span>
                        <strong>{lastSyncTime ? lastSyncTime.toLocaleTimeString() : "Never"}</strong>
                      </div>
                      <div className="autosync-status-row">
                        <span>Processed emails</span>
                        <strong>{gmailMessages.length}</strong>
                      </div>
                      <div className="autosync-status-row">
                        <span>Errors</span>
                        <strong className={syncErrors.length > 0 ? "text-danger" : "text-success"}>
                          {syncErrors.length}
                        </strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="outline-button full"
                      onClick={() => setAutoSyncEnabled((prev) => !prev)}
                    >
                      {autoSyncEnabled ? "Turn Off Auto Sync" : "Turn On Auto Sync"}
                    </button>
                  </article>

                  <article className="dashboard-card dashboard-side-card dashboard-calendar-card">
                    <div className="dashboard-side-heading">
                      <div className="ai-symbol" aria-hidden="true"></div>
                      <div>
                        <h2>Google Calendar</h2>
                        <p>Every AI-detected event synced to your calendar.</p>
                      </div>
                    </div>

                    <div className="dashboard-connection">
                      <span className={gmailStatus.startsWith("Connected") ? "green-dot" : "orange-dot"}></span>
                      <span>
                        {gmailStatus.startsWith("Connected") ? "Connected:" : "Status:"}
                      </span>
                      <strong>{gmailStatus.replace("Connected: ", "")}</strong>
                    </div>

                    <div className="autosync-status-list">
                      <div className="autosync-status-row">
                        <span>Total calendar events</span>
                        <strong>{scheduledCalendarEvents.length}</strong>
                      </div>
                      <div className="autosync-status-row">
                        <span>Deadlines</span>
                        <strong>{calendarEventCountsByType["Deadline"] || 0}</strong>
                      </div>
                      <div className="autosync-status-row">
                        <span>Meetings</span>
                        <strong>{calendarEventCountsByType["Meeting"] || 0}</strong>
                      </div>
                      <div className="autosync-status-row">
                        <span>Reminders</span>
                        <strong>{calendarEventCountsByType["Reminder"] || 0}</strong>
                      </div>
                      <div className="autosync-status-row">
                        <span>Sync failures</span>
                        <strong className={calendarFailedCount > 0 ? "text-danger" : "text-success"}>
                          {calendarFailedCount}
                        </strong>
                      </div>
                    </div>

                    {scheduledCalendarEvents.length > 0 && (
                      <div className="deadline-monitor-list calendar-events-list">
                        {scheduledCalendarEvents.slice(0, 5).map((event, index) => (
                          <div
                            className="deadline-monitor-row"
                            key={`${ticketId(event.ticket)}-${index}`}
                          >
                            <div>
                              <strong>{event.title}</strong>
                              <span>{event.type}</span>
                            </div>
                            <div className="deadline-monitor-actions">
                              <span className="badge badge-gray">{event.type}</span>
                              {event.link && (
                                <button
                                  type="button"
                                  className="text-button calendar-view-link"
                                  onClick={() => openGoogleCalendar(event.link)}
                                >
                                  View in Calendar
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      className="primary-button full"
                      onClick={() => openGoogleCalendar()}
                    >
                      Open Google Calendar <span aria-hidden="true"></span>
                    </button>
                  </article>

                  <article className="dashboard-card dashboard-side-card dashboard-ai-card">
                    <div className="dashboard-side-heading">
                      <div className="ai-symbol">AI</div>

                      <div>
                        <h2>AI Support Assistant</h2>
                        <p>
                          Get instant help summarizing tickets, drafting replies and finding solutions.
                        </p>
                      </div>
                    </div>

                    <button
                      className="primary-button full"
                      onClick={() => setActive("AI Assistant")}
                    >
                      <span aria-hidden="true"></span> AI Support
                    </button>
                  </article>

                  <article className="dashboard-card dashboard-side-card dashboard-insights-card">
                    <div className="dashboard-side-heading">
                      <div className="ai-symbol">AI</div>
                      <div>
                        <h2>AI Insights</h2>
                        <p>Patterns AI has spotted across your tickets.</p>
                      </div>
                    </div>

                    <div className="ai-insight-list">
                      {aiInsights.map((insight) => (
                        <div className="ai-insight-row" key={insight.key}>
                          <span className="ai-insight-label">{insight.label}</span>
                          <strong className="ai-insight-value">{insight.value}</strong>
                          <span className="ai-insight-detail">{insight.detail}</span>
                        </div>
                      ))}
                    </div>
                  </article>

                  <article className="dashboard-card dashboard-side-card dashboard-deadline-card">
                    <div className="dashboard-side-heading">
                      <div className="ai-symbol ai-symbol-warning"></div>
                      <div>
                        <h2>Deadline Monitor</h2>
                        <p>Tickets closest to their response deadline.</p>
                      </div>
                    </div>

                    {upcomingDeadlineTickets.length === 0 ? (
                      <div className="empty-state compact">
                        <p>No upcoming deadlines.</p>
                      </div>
                    ) : (
                      <div className="deadline-monitor-list">
                        {upcomingDeadlineTickets.map((ticket) => (
                          <div className="deadline-monitor-row" key={ticketId(ticket)}>
                            <div>
                              <strong>{ticket.subject || "Untitled ticket"}</strong>
                              <span>{ticket.deadlineStatus || "Deadline set"}</span>
                            </div>
                            <div className="deadline-monitor-actions">
                              <span className={priorityClass(ticket.priority)}>
                                {ticket.priority || "Medium"}
                              </span>
                              {ticket.calendarEventLink && (
                                <button
                                  type="button"
                                  className="text-button calendar-view-link"
                                  onClick={() => openGoogleCalendar(ticket.calendarEventLink)}
                                >
                                  View in Calendar
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>

                  <article className="dashboard-card dashboard-side-card dashboard-actions-card">
                    <div className="dashboard-side-heading">
                      <div className="ai-symbol">AI</div>
                      <div>
                        <h2>AI Actions</h2>
                        <p>Suggested next steps from the assistant.</p>
                      </div>
                    </div>

                    {aiActionItems.length === 0 ? (
                      <div className="empty-state compact">
                        <p>No AI actions pending.</p>
                      </div>
                    ) : (
                      <div className="ai-action-list">
                        {aiActionItems.map(({ ticket, action }) => (
                          <div className="ai-action-row" key={ticketId(ticket)}>
                            <div>
                              <strong>{ticket.subject || "Untitled ticket"}</strong>
                              <span>{action}</span>
                            </div>
                            <button
                              type="button"
                              className="text-button"
                              onClick={() => setActive("Tickets")}
                            >
                              Review
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                </section>
              </div>
            </div>
          )}

          {/* TICKETS */}

          {active === "Tickets" && (
            <div>

              <div className="page-heading">

                <div>
                  <p className="eyebrow">
                    SUPPORT
                  </p>

                  <h2>
                    All Tickets
                  </h2>

                  <p className="muted">
                    Create and manage
                    customer tickets.
                  </p>
                </div>

                <button
                  className="primary-button"
                  onClick={() =>
                    setShowTicketForm(true)
                  }
                >
                  + New Ticket
                </button>

              </div>

              {message && (
                <div className="alert">
                  {message}
                </div>
              )}

              <section className="panel">

                <div className="search-box">

                  <span>Search</span>

                  <input
                    value={search}
                    onChange={(e) =>
                      setSearch(
                        e.target.value
                      )
                    }
                    placeholder="Search tickets..."
                  />

                </div>

                <div className="ticket-list">

                  {filteredTickets.length ===
                  0 ? (
                    <div className="empty-state">
                      No tickets found.
                    </div>
                  ) : (
                    filteredTickets.map(
                      (ticket) => {
                        const id = ticketId(ticket);
                        const replyState = replyDrafts[id];
                        const canReply =
                          Boolean(ticket.gmailMessageId) &&
                          hasUsableSender(ticket.sender);

                        return (
                          <article
                            className="ticket-reply-item"
                            key={id}
                          >
                            <div className="ticket-row">
                              <CategoryIcon category={ticket.category} subject={ticket.subject} sender={ticket.sender} />

                              <div>

                                <div className="ticket-title">
                                  {ticket.subject ||
                                    "Untitled"}
                                </div>

                                <div className="ticket-meta">
                                  {ticket.sender ||
                                    "Unknown customer"}
                                </div>

                                <div className="ticket-meta">
  {ticket.summary ||
    "No summary"}
</div>

<div className="ai-insights-panel">
  <strong>AI Insights</strong>
  <div>Category: {ticket.category || "Other"}</div>
  <div>Intent: {ticketIntent(ticket)}</div>
  <div>Priority: {ticket.priority || "Medium"}</div>
  <div>Sentiment: {ticket.sentiment || "Neutral"}</div>
  <div>
    Escalation risk:{" "}
    <span className={`escalation-risk risk-${escalationRisk(ticket).toLowerCase()}`}>
      {escalationRisk(ticket)}
    </span>
  </div>
  {ticket.escalationRecommendation && (
    <div>Recommendation: {ticket.escalationRecommendation}</div>
  )}
  {ticket.deadline && (
    <>
      <div>Deadline: {new Date(ticket.deadline).toLocaleString()}</div>
      {ticket.deadlineReason && <div>Deadline reason: {ticket.deadlineReason}</div>}
      <div>Deadline status: {ticket.deadlineStatus || "Upcoming"}</div>
    </>
  )}
  {(ticket.calendarEvents && ticket.calendarEvents.length > 0
    ? ticket.calendarEvents
    : ticket.calendarEventId || ticket.calendarEventStatus === "Failed"
    ? [
        {
          type: ticket.calendarEventType,
          calendarEventId: ticket.calendarEventId,
          calendarEventLink: ticket.calendarEventLink,
          calendarEventStatus: ticket.calendarEventStatus,
          calendarEventError: ticket.calendarEventError,
        },
      ]
    : []
  ).map((event, index) => (
    <div key={`${ticketId(ticket)}-cal-${index}`}>
      <div>Calendar event type: {event.type || "Deadline"}</div>
      {event.calendarEventStatus === "Scheduled" && event.calendarEventId ? (
        <div className="calendar-status-row">
          <span className="green-dot" />
          Calendar event scheduled
          {event.calendarEventLink && (
            <button
              type="button"
              className="text-button calendar-open-btn"
              onClick={() => openGoogleCalendar(event.calendarEventLink)}
            >
              Open in Google Calendar
            </button>
          )}
        </div>
      ) : event.calendarEventStatus === "Failed" ? (
        <div className="calendar-status-row">
          <span className="orange-dot" />
          Calendar sync failed
          {event.calendarEventError && (
            <span className="ai-insight-detail">({event.calendarEventError})</span>
          )}
        </div>
      ) : (
        <div className="calendar-status-row">
          <span className="orange-dot" />
          Not yet synced to calendar
        </div>
      )}
    </div>
  ))}
  {ticket.suggestedResponse && (
    <div className="ai-suggested-reply-preview">
      <span className="ai-insight-label">AI suggested reply</span>
      <p>{ticket.suggestedResponse}</p>
    </div>
  )}
  <button
    type="button"
    className="text-button ai-suggest-reply-btn"
    onClick={() => draftTicketReply(ticket)}
    disabled={!canReply || replyState?.loading || replyState?.sending}
    title={
      canReply
        ? "Generate an AI-suggested reply"
        : "Replies require a Gmail-backed ticket with a valid sender email"
    }
  >
    {replyState?.loading ? "Generating..." : " AI Suggested Reply"}
  </button>
</div>

                                {ticket.replySentAt && (
                                  <div className="ticket-meta">
                                    Reply sent:{" "}
                                    {new Date(
                                      ticket.replySentAt
                                    ).toLocaleString()}
                                  </div>
                                )}

                              </div>

                              <div className="badges">

                                <span className="badge badge-gray">
                                  {ticket.category ||
                                    "Other"}
                                </span>

                                <span
                                  className={priorityClass(
                                    ticket.priority
                                  )}
                                >
                                  {ticket.priority ||
                                    "Medium"}
                                </span>

                                <span className="badge badge-gray">
                                  {ticket.status ||
                                    "Open"}
                                </span>

                                <button
                                  className="outline-button compact-action"
                                  onClick={() =>
                                    draftTicketReply(ticket)
                                  }
                                  disabled={
                                    !canReply ||
                                    replyState?.loading ||
                                    replyState?.sending
                                  }
                                  title={
                                    canReply
                                      ? "Generate an editable email reply"
                                      : "Replies require a Gmail-backed ticket with a valid sender email"
                                  }
                                >
                                  {replyState?.loading
                                    ? "Drafting..."
                                    : "Draft Reply"}
                                </button>

                              </div>

                            </div>

                            {replyState && (
                              <div className="reply-draft-panel">
                                <div className="reply-draft-header">
                                  <strong>Email reply draft</strong>
                                  <div className="reply-draft-header-meta">
                                    <span
                                      className={`reply-source-tag ${
                                        replyState.source === "fallback"
                                          ? "is-fallback"
                                          : "is-agentrouter"
                                      }`}
                                    >
                                      {replyState.source === "fallback"
                                        ? "Drafted locally"
                                        : replyState.source === "agentrouter"
                                        ? "Drafted by AgentRouter"
                                        : "Generating draft"}
                                    </span>
                                    <span>
                                      Review before sending through Gmail.
                                    </span>
                                  </div>
                                </div>

                                <textarea
                                  value={replyState.draft}
                                  onChange={(event) =>
                                    editReplyDraft(
                                      ticket,
                                      event.target.value
                                    )
                                  }
                                  disabled={
                                    replyState.loading ||
                                    replyState.sending
                                  }
                                  rows={7}
                                />

                                {replyState.error && (
                                  <div className="reply-draft-error">
                                    <p>{replyState.error}</p>
                                    {replyState.error
                                      .toLowerCase()
                                      .includes("reconnect gmail") && (
                                      <button
                                        className="outline-button compact-action"
                                        onClick={connectGmail}
                                        disabled={replyState.sending}
                                      >
                                        Reconnect Gmail
                                      </button>
                                    )}
                                  </div>
                                )}

                                {replyState.success && (
                                  <p className="reply-draft-success">
                                    {replyState.success}
                                  </p>
                                )}

                                <div className="reply-draft-actions">
                                  <button
                                    className="outline-button"
                                    onClick={() =>
                                      closeReplyDraft(ticket)
                                    }
                                    disabled={
                                      replyState.sending
                                    }
                                  >
                                    Cancel
                                  </button>

                                  <button
                                    className="primary-button"
                                    onClick={() =>
                                      sendTicketReply(ticket)
                                    }
                                    disabled={
                                      replyState.loading ||
                                      replyState.sending ||
                                      !replyState.draft.trim()
                                    }
                                  >
                                    {replyState.sending
                                      ? "Sending..."
                                      : "Send Reply"}
                                  </button>
                                </div>
                              </div>
                            )}
                          </article>
                        );
                      }
                    )
                  )}

                </div>

              </section>

            </div>
          )}

          {/* GMAIL ANALYZER */}

          {active === "Gmail Analyzer" && (
            <section className="gmail-page">

              <div className="page-heading">

                <div>
                  <p className="eyebrow">
                    EMAIL INTELLIGENCE
                  </p>

                  <h2>
                    Gmail Priority Inbox
                  </h2>

                  <p className="muted">
                    View your Gmail conversations
                    analyzed by AgentRouter AI.
                  </p>
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: "10px",
                  }}
                >

                  <button
                    className="outline-button"
                    onClick={
                      loadGmailMessages
                    }
                    disabled={
                      gmailLoading
                    }
                  >
                    Refresh
                  </button>

                  <button
                    className="outline-button"
                    onClick={
                      clearGmailMessages
                    }
                    disabled={
                      gmailLoading ||
                      gmailMessages.length ===
                        0
                    }
                  >
                    Clear analyzed
                  </button>

                  <button
                    className="icon-button recycle-icon-button"
                    title="Recycle Bin"
                    aria-label="Recycle Bin"
                    onClick={() => {
                      loadDeletedMessages();
                      setActive(
                        "Recycle Bin"
                      );
                    }}
                  >
                    <NavIcon name="Recycle Bin" />
                    {deletedMessages.length > 0 && (
                      <span className="icon-count">
                        {deletedMessages.length}
                      </span>
                    )}
                  </button>

                  <button
                    className="primary-button"
                    onClick={
                      gmailStatus.startsWith(
                        "Connected"
                      )
                        ? analyzeGmail
                        : connectGmail
                    }
                    disabled={
                      gmailLoading
                    }
                  >
                    {gmailLoading
                      ? "Processing..."
                      : gmailStatus.startsWith(
                          "Connected"
                        )
                      ? "Fetch & Analyze Gmail"
                      : "Connect Gmail"}
                  </button>

                </div>

              </div>

              <div className="gmail-integration-card">

                <div className="gmail-integration-row">
                  <div className="gmail-integration-item">
                    <span className="gmail-integration-label">Gmail connection</span>
                    <span className="gmail-integration-value">
                      <span
                        className={
                          gmailStatus.startsWith("Connected") ? "green-dot" : "orange-dot"
                        }
                      ></span>
                      {gmailStatus}
                    </span>
                  </div>

                  <div className="gmail-integration-item">
                    <span className="gmail-integration-label">Backend</span>
                    <span className="gmail-integration-value">
                      <span
                        className={
                          backendStatus.startsWith("Connected") || backendStatus === "OK"
                            ? "green-dot"
                            : "orange-dot"
                        }
                      ></span>
                      {backendStatus}
                    </span>
                  </div>

                  <div className="gmail-integration-item">
                    <span className="gmail-integration-label">Ticket creation</span>
                    <span className="gmail-integration-value">
                      <span className={gmailMessages.length > 0 ? "green-dot" : "orange-dot"}></span>
                      {gmailMessages.length > 0
                        ? `${gmailMessages.length} ticket${gmailMessages.length === 1 ? "" : "s"} created from Gmail`
                        : "No tickets created yet"}
                    </span>
                  </div>

                  <div className="gmail-integration-item">
                    <span className="gmail-integration-label">Auto sync</span>
                    <span className="gmail-integration-value">
                      <span className={autoSyncEnabled ? "green-dot" : "orange-dot"}></span>
                      {autoSyncEnabled ? "ON — every 45s" : "OFF"}
                    </span>
                  </div>

                  <div className="gmail-integration-item">
                    <span className="gmail-integration-label">Last sync</span>
                    <span className="gmail-integration-value">
                      {lastSyncTime ? lastSyncTime.toLocaleTimeString() : "Not synced yet"}
                    </span>
                  </div>

                  <div className="gmail-integration-item">
                    <span className="gmail-integration-label">Sync errors</span>
                    <span className="gmail-integration-value">
                      <span className={syncErrors.length > 0 ? "orange-dot" : "green-dot"}></span>
                      {syncErrors.length > 0 ? `${syncErrors.length} recent error${syncErrors.length === 1 ? "" : "s"}` : "None"}
                    </span>
                  </div>
                </div>

                <div className="gmail-integration-actions">
                  <button
                    className="outline-button"
                    onClick={loadGmailMessages}
                    disabled={gmailLoading}
                  >
                    {gmailLoading ? "Syncing..." : "Sync Emails"}
                  </button>

                  <button
                    className="primary-button"
                    onClick={
                      gmailStatus.startsWith("Connected") ? analyzeGmail : connectGmail
                    }
                    disabled={gmailLoading}
                  >
                    {gmailLoading
                      ? "Analyzing..."
                      : gmailStatus.startsWith("Connected")
                      ? "Analyze Emails"
                      : "Connect Gmail"}
                  </button>

                  <button
                    className="outline-button"
                    onClick={() => setAutoSyncEnabled((prev) => !prev)}
                  >
                    {autoSyncEnabled ? "Turn Auto Sync Off" : "Turn Auto Sync On"}
                  </button>
                </div>

                {syncErrors.length > 0 && (
                  <div className="sync-error-log">
                    {syncErrors.map((err, i) => (
                      <div key={i} className="sync-error-row">
                        <span>{err.at.toLocaleTimeString()}</span>
                        <span>{err.message}</span>
                      </div>
                    ))}
                  </div>
                )}

              </div>

              {gmailStatus === "Not connected" && (
                <div className="alert alert-warning">
                  <strong>Gmail disconnected.</strong> Connect your Gmail account to enable auto sync and AI ticket analysis.
                </div>
              )}

              {gmailStatus === "Unavailable" && (
                <div className="alert">
                  <strong>Gmail unavailable.</strong> The backend couldn't reach Gmail. Check your connection and try again.
                </div>
              )}

              {gmailError && gmailError.toLowerCase().includes("gemini") && (
                <div className="alert">
                  <strong>AI analysis unavailable.</strong> Gemini is not responding — emails will sync but won't be analyzed until it's back.
                </div>
              )}

              {gmailError && (
                <div className="alert">
                  <strong>
                    Gmail error:
                  </strong>{" "}
                  {gmailError}
                </div>
              )}

              {/* STAT CARDS */}

              <div
                className="stats-grid"
                style={{
                  marginTop: "24px",
                }}
              >

                <div className="panel">
                  <p className="eyebrow">
                    TOTAL
                  </p>

                  <h2>
                    {totalGmail}
                  </h2>

                  <p className="muted">
                    Emails analyzed
                  </p>
                </div>

                <div className="panel">
                  <p className="eyebrow">
                    HIGH PRIORITY
                  </p>

                  <h2>
                    {highGmail}
                  </h2>

                  <p className="muted">
                    Immediate attention
                  </p>
                </div>

                <div className="panel">
                  <p className="eyebrow">
                    MEDIUM
                  </p>

                  <h2>
                    {mediumGmail}
                  </h2>

                  <p className="muted">
                    Normal attention
                  </p>
                </div>

                <div className="panel">
                  <p className="eyebrow">
                    LOW
                  </p>

                  <h2>
                    {lowGmail}
                  </h2>

                  <p className="muted">
                    Low urgency
                  </p>
                </div>

              </div>

              {/* SEARCH */}

              <section
                className="panel"
                style={{
                  marginTop: "24px",
                }}
              >

                <div
                  style={{
                    display: "flex",
                    gap: "12px",
                    alignItems: "center",
                    flexWrap: "wrap",
                  }}
                >

                  <div
                    className="search-box"
                    style={{
                      flex: 1,
                      minWidth:
                        "280px",
                    }}
                  >

                    <span>Search</span>

                    <input
                      value={
                        gmailSearch
                      }
                      onChange={(e) =>
                        setGmailSearch(
                          e.target.value
                        )
                      }
                      placeholder="Search sender, subject, summary..."
                    />

                  </div>

                  <select
                    value={
                      gmailFilter
                    }
                    onChange={(e) =>
                      setGmailFilter(
                        e.target.value
                      )
                    }
                    style={{
                      padding:
                        "12px 16px",
                      borderRadius:
                        "8px",
                      border:
                        "1px solid #ddd",
                      background:
                        "white",
                    }}
                  >

                    <option value="All">
                      All priorities
                    </option>

                    <option value="High">
                      High
                    </option>

                    <option value="Medium">
                      Medium
                    </option>

                    <option value="Low">
                      Low
                    </option>

                  </select>

                </div>

              </section>

              {/* EMAIL LIST */}

              <section
                className="panel"
                style={{
                  marginTop: "24px",
                }}
              >

                <div className="panel-heading">

                  <div>
                    <h3>
                      Gmail Conversations
                    </h3>

                    <p>
                      {
                        filteredGmailMessages.length
                      } conversations shown
                    </p>
                  </div>

                </div>

                {gmailLoading ? (
                  <div className="gmail-skeleton-container">
                    <div className="gmail-skeleton-header">
                      <div className="spinner-green"></div>
                      <div>
                        <h3>Analyzing Gmail...</h3>
                        <p>Gmail messages are being retrieved and analyzed by AgentRouter.</p>
                      </div>
                    </div>
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="gmail-skeleton-card skeleton">
                        <div className="skeleton-line skeleton-title"></div>
                        <div className="skeleton-line skeleton-body"></div>
                        <div className="skeleton-line skeleton-meta"></div>
                      </div>
                    ))}
                  </div>
                ) : !gmailStatus.startsWith(
                    "Connected"
                  ) ? (
                  <div className="empty-state">

                    <h3>
                      Gmail is not connected
                    </h3>

                    <p>
                      Connect your Gmail
                      account to start
                      analyzing emails.
                    </p>

                    <button
                      className="primary-button"
                      onClick={
                        connectGmail
                      }
                    >
                      Connect Gmail
                    </button>

                  </div>
                ) : filteredGmailMessages.length ===
                  0 ? (
                  <div className="empty-state">

                    <h3>
                      No analyzed emails
                    </h3>

                    <p>
                      Click "Fetch & Analyze
                      Gmail" to retrieve
                      messages from your
                      inbox.
                    </p>

                    <button
                      className="primary-button"
                      onClick={
                        analyzeGmail
                      }
                    >
                      Fetch & Analyze Gmail
                    </button>

                  </div>
                ) : (
                  <div className="ticket-list">

                    {filteredGmailMessages.map(
                      (mail: Ticket) => (
                        <div
                          className="ticket-row"
                          key={
                            mail._id ||
                            mail.gmailMessageId
                          }
                        >
                          <CategoryIcon category={mail.category} subject={mail.subject} sender={mail.sender} />

                          <div
                            style={{
                              flex: 1,
                              minWidth: 0,
                            }}
                          >

                            <div className="ticket-title">
                              {mail.subject ||
                                "No subject"}
                            </div>

                            <div className="ticket-meta">
                              From:{" "}
                              {mail.sender ||
                                "Unknown sender"}
                            </div>

                            <div
                              className="ticket-meta"
                              style={{
                                marginTop:
                                  "8px",
                              }}
                            >
                              {mail.summary ||
                                "No AI summary available."}
                            </div>

                            <div
                              className="ticket-meta"
                              style={{
                                marginTop:
                                  "8px",
                              }}
                            >
                              {mail.receivedAt
                                ? new Date(
                                    mail.receivedAt
                                  ).toLocaleString()
                                : "Date unavailable"}
                            </div>

                          </div>

                          <div
                            className="badges"
                            style={{
                              minWidth:
                                "180px",
                            }}
                          >

                            <span className="badge badge-gray">
                              {mail.category ||
                                "Other"}
                            </span>

                            <span
                              className={priorityClass(
                                mail.priority
                              )}
                            >
                              {mail.priority ||
                                "Medium"}
                            </span>

                            <span className="badge badge-gray">
                              {mail.sentiment ||
                                "Neutral"}
                            </span>

                            <span className="badge badge-gray">
                              {mail.status ||
                                "Open"}
                            </span>

                            <button
                              className="delete-button"
                              onClick={() =>
                                moveGmailToTrash(
                                  mail
                                )
                              }
                              disabled={
                                gmailLoading
                              }
                            >
                              Delete
                            </button>

                          </div>

                        </div>
                      )
                    )}

                  </div>
                )}

              </section>

            </section>
          )}

          {/* RECYCLE BIN */}

          {active === "Recycle Bin" && (
            <section className="gmail-page">

              <div className="page-heading">

                <div>
                  <p className="eyebrow">
                    RECOVERY
                  </p>

                  <h2>
                    Recycle Bin
                  </h2>

                  <p className="muted">
                    Deleted Gmail conversations
                    stay here for 30 days before
                    permanent deletion.
                  </p>
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: "10px",
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    className="outline-button"
                    onClick={
                      loadDeletedMessages
                    }
                    disabled={
                      gmailLoading
                    }
                  >
                    Refresh
                  </button>

                  <button
                    className="primary-button"
                    onClick={() =>
                      setActive(
                        "Gmail Analyzer"
                      )
                    }
                  >
                    Back to Gmail
                  </button>
                </div>

              </div>

              {gmailError && (
                <div className="alert">
                  {gmailError}
                </div>
              )}

              <section className="panel">

                <div className="panel-heading">

                  <div>
                    <h3>
                      Deleted Conversations
                    </h3>

                    <p>
                      {
                        deletedMessages.length
                      } conversations in recycle bin
                    </p>
                  </div>

                </div>

                {deletedMessages.length === 0 ? (
                  <div className="empty-state">

                    <h3>
                      Recycle bin is empty
                    </h3>

                    <p>
                      Emails you delete from
                      the dashboard will appear
                      here for 30 days.
                    </p>

                  </div>
                ) : (
                  <div className="ticket-list">

                    {deletedMessages.map(
                      (mail: Ticket) => (
                        <div
                          className="ticket-row"
                          key={
                            ticketId(mail)
                          }
                        >
                          <CategoryIcon category={mail.category} subject={mail.subject} sender={mail.sender} />

                          <div
                            style={{
                              flex: 1,
                              minWidth: 0,
                            }}
                          >

                            <div className="ticket-title">
                              {mail.subject ||
                                "No subject"}
                            </div>

                            <div className="ticket-meta">
                              From:{" "}
                              {mail.sender ||
                                "Unknown sender"}
                            </div>

                            <div className="ticket-meta">
                              Deletes permanently in{" "}
                              {daysRemaining(
                                mail.expiresAt
                              )}
                            </div>

                            <div className="ticket-meta">
                              Deleted:{" "}
                              {mail.deletedAt
                                ? new Date(
                                    mail.deletedAt
                                  ).toLocaleString()
                                : "Unknown"}
                            </div>

                          </div>

                          <div
                            className="badges"
                            style={{
                              minWidth:
                                "230px",
                            }}
                          >

                            <span className="badge badge-gray">
                              {mail.category ||
                                "Other"}
                            </span>

                            <span
                              className={priorityClass(
                                mail.priority
                              )}
                            >
                              {mail.priority ||
                                "Medium"}
                            </span>

                            <button
                              className="outline-button"
                              onClick={() =>
                                restoreGmailMessage(
                                  mail
                                )
                              }
                              disabled={
                                gmailLoading
                              }
                            >
                              Restore
                            </button>

                            <button
                              className="delete-button"
                              onClick={() =>
                                permanentlyDeleteGmailMessage(
                                  mail
                                )
                              }
                              disabled={
                                gmailLoading
                              }
                            >
                              Delete forever
                            </button>

                          </div>

                        </div>
                      )
                    )}

                  </div>
                )}

                {assistantLoading && (
                  <div className="chat-message">
                    <strong>AI Assistant</strong>
                    <div style={{ marginTop: "10px" }}>
                      <div className="typing-loader">
                        <span></span>
                        <span></span>
                        <span></span>
                      </div>
                    </div>
                  </div>
                )}

              </section>

            </section>
          )}

          {/* AI ASSISTANT */}

          {active === "AI Assistant" && (
            <section className="assistant-container-page">

              {/* Chat history / loading / error feed or Welcome panel */}
              {assistantSentQuestion || assistantLoading || assistantError || assistantAnswer ? (
                <div className="assistant-chat-panel">

                  {/* Sent Question */}
                  {assistantSentQuestion && (
                    <div className="chat-message user-chat-message">
                      <div className="chat-avatar user-avatar-chat">
                        {userInitials}
                      </div>
                      <div className="chat-bubble user-bubble">
                        <p>{assistantSentQuestion}</p>
                      </div>
                    </div>
                  )}

                  {/* Assistant Response Loading */}
                  {assistantLoading && (
                    <div className="chat-message assistant-chat-message">
                      <div className="chat-avatar assistant-avatar-chat">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#599345" strokeWidth="2"><path d="M12 3c0 4.5 1.5 6 6 6-4.5 0-6 1.5-6 6 0-4.5-1.5-6-6-6 4.5 0 6-1.5 6-6z" fill="#eaf4e8"/></svg>
                      </div>
                      <div className="chat-bubble assistant-bubble loading-bubble">
                        <strong>AI Assistant is thinking...</strong>
                        <div className="typing-loader assistant-loader" aria-label="AI response loading" style={{ marginTop: "8px" }}>
                          <span></span>
                          <span></span>
                          <span></span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Assistant Error */}
                  {assistantError && (
                    <div className="chat-message assistant-chat-message">
                      <div className="chat-avatar assistant-avatar-chat error-avatar">

                      </div>
                      <div className="chat-bubble assistant-bubble error-bubble">
                        <p className="assistant-error-text">{assistantError}</p>
                      </div>
                    </div>
                  )}

                  {/* Assistant Response Answer */}
                  {assistantAnswer && (
                    <div className="chat-message assistant-chat-message">
                      <div className="chat-avatar assistant-avatar-chat">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#599345" strokeWidth="2"><path d="M12 3c0 4.5 1.5 6 6 6-4.5 0-6 1.5-6 6 0-4.5-1.5-6-6-6 4.5 0 6-1.5 6-6z" fill="#eaf4e8"/></svg>
                      </div>
                      <div className="chat-bubble assistant-bubble">
                        {assistantSource && (
                          <span
                            className="assistant-source-tag"
                            title={assistantProviderError || assistantSource}
                          >
                            Source: {assistantSource}
                          </span>
                        )}
                        {assistantProviderError && (
                          <p className="assistant-provider-error">
                            {assistantProviderError}
                          </p>
                        )}
                        <div className="assistant-answer">
                          {renderAssistantAnswer(assistantAnswer)}
                        </div>
                        {/* Reset / New Chat Button */}
                        <button
                          className="new-chat-reset-btn"
                          onClick={() => {
                            setAssistantQuestion("");
                            setAssistantSentQuestion("");
                            setAssistantAnswer("");
                            setAssistantError("");
                            setAssistantProviderError("");
                          }}
                        >
                          Reset Conversation
                        </button>
                      </div>
                    </div>
                  )}

                </div>
              ) : (
                /* Initial Welcome & Suggestion Cards Panel */
                <div className="assistant-welcome-panel">

                  <div className="assistant-welcome-icon-box">
                    <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="#599345" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 3c0 4.5 1.5 6 6 6-4.5 0-6 1.5-6 6 0-4.5-1.5-6-6-6 4.5 0 6-1.5 6-6z" fill="#eaf4e8" />
                      <path d="M17 16h4M19 14v4" stroke="#599345" strokeWidth="2" />
                    </svg>
                  </div>

                  <h2>How can I help you today?</h2>
                  <p className="welcome-subtitle">Ask anything about your support data and get intelligent insights.</p>

                </div>
              )}

              {/* Suggestion cards always visible below the feed or welcome message */}
              <div className="assistant-suggestion-grid" style={{ marginBottom: "20px" }}>

                <div
                  className="assistant-suggestion-card"
                  onClick={() => {
                    const q = "Analyse the recent 5 tickets";
                    askAssistant(q);
                  }}
                >
                  <div className="suggestion-card-icon">
                    <svg viewBox="0 0 24 24" width="20" height="20" stroke="#599345" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
                  </div>
                  <div className="suggestion-card-text">
                    <h3>Analyse the recent 5 tickets</h3>
                    <p>Get insights and patterns from your latest 5 tickets</p>
                  </div>
                </div>

                <div
                  className="assistant-suggestion-card"
                  onClick={() => {
                    const q = "Analyse high priority tickets";
                    askAssistant(q);
                  }}
                >
                  <div className="suggestion-card-icon">
                    <svg viewBox="0 0 24 24" width="20" height="20" stroke="#599345" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
                  </div>
                  <div className="suggestion-card-text">
                    <h3>Analyse high priority tickets</h3>
                    <p>Review and analyze all high priority tickets</p>
                  </div>
                </div>

                <div
                  className="assistant-suggestion-card"
                  onClick={() => {
                    const q = "Summarize the most frequent tickets";
                    askAssistant(q);
                  }}
                >
                  <div className="suggestion-card-icon">
                    <svg viewBox="0 0 24 24" width="20" height="20" stroke="#599345" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"></path><path d="M22 12A10 10 0 0 0 12 2v10z"></path></svg>
                  </div>
                  <div className="suggestion-card-text">
                    <h3>Summarize the most frequent tickets</h3>
                    <p>Identify the most common tickets and their trends</p>
                  </div>
                </div>

              </div>

              {/* Chat Input Container */}
              <div className="assistant-chat-input-wrapper">
                <div className="chat-input-textarea-row">
                  <textarea
                    value={assistantQuestion}
                    onChange={(event) => setAssistantQuestion(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey && !assistantLoading) {
                        event.preventDefault();
                        askAssistant();
                      }
                    }}
                    placeholder="Ask anything about your support data..."
                    disabled={assistantLoading}
                    rows={2}
                  />
                </div>
                <div className="chat-input-footer-row">
                  <div /> {/* Left empty space placeholder */}
                  <button
                    className="submit-arrow-btn"
                    onClick={() => askAssistant()}
                    disabled={assistantLoading || !assistantQuestion.trim()}
                  >
                    <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="19" x2="12" y2="5"></line>
                      <polyline points="5 12 12 5 19 12"></polyline>
                    </svg>
                  </button>
                </div>
              </div>

              {/* Disclaimer footer */}
              <p className="assistant-disclaimer">
                AI can make mistakes. Please verify important information.
              </p>

            </section>
          )}

          {/* SETTINGS */}

          {active === "Settings" && (
            <section className="feature-page">
              <p className="eyebrow">CONFIGURATION</p>
              <h2>Settings</h2>

              <div className="panel" style={{ marginBottom: "24px" }}>
                <h3 style={{ margin: "0 0 16px", fontSize: "16px", fontWeight: 800 }}>Appearance & Theme</h3>
                <div className="theme-toggle-row">
                  <div>
                    <strong>Workspace Theme</strong>
                    <span>Switch between light and dark visual themes across the application.</span>
                  </div>
                  <button
                    type="button"
                    className={`theme-toggle-btn ${theme === "dark" ? "is-dark" : "is-light"}`}
                    onClick={toggleTheme}
                    title={`Switch to ${theme === "dark" ? "Light" : "Dark"} Mode`}
                  >
                    <span className="theme-opt light-opt"> Light</span>
                    <span className="theme-opt dark-opt">Dark</span>
                    <span className="theme-slider" />
                  </button>
                </div>
              </div>

              <div className="panel">
                <h3 style={{ margin: "0 0 16px", fontSize: "16px", fontWeight: 800 }}>System Status</h3>
                <div className="settings-list">
                  <div>
                    <strong>Backend status</strong>
                    <span>{backendStatus}</span>
                  </div>
                  <div>
                    <strong>Gmail status</strong>
                    <span>{gmailStatus}</span>
                  </div>
                  <div>
                    <strong>Analyzed emails</strong>
                    <span>{gmailMessages.length}</span>
                  </div>
                </div>
              </div>
            </section>
          )}

          </div>

        </section>

      </main>

      {showLogoutConfirm && (
        <div className="modal-overlay">
          <div className="modal logout-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="logout-confirm-title">
            <div className="logout-confirm-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M15 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-2" />
                <path d="M10 12h10M17 9l3 3-3 3" />
              </svg>
            </div>

            <h2 id="logout-confirm-title">Log out?</h2>

            <p>
              You will return to the landing page and can sign in again anytime.
            </p>

            <div className="modal-actions">
              <button
                type="button"
                className="outline-button"
                onClick={() => setShowLogoutConfirm(false)}
              >
                Cancel
              </button>

              <button
                type="button"
                className="primary-button logout-confirm-action"
                onClick={confirmLogout}
              >
                Log out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NEW TICKET MODAL */}

      {showTicketForm && (
        <div className="modal-overlay">

          <div className="modal">

            <h2>
              Create Ticket
            </h2>

            <form
              onSubmit={
                createTicket
              }
            >

              <label>
                Ticket title

                <input
                  value={
                    newTicket.title
                  }
                  onChange={(e) =>
                    setNewTicket({
                      ...newTicket,
                      title:
                        e.target.value,
                    })
                  }
                  placeholder="Enter ticket title"
                />
              </label>

              <label>
                Customer

                <input
                  value={
                    newTicket.customer
                  }
                  onChange={(e) =>
                    setNewTicket({
                      ...newTicket,
                      customer:
                        e.target.value,
                    })
                  }
                  placeholder="Customer email/name"
                />
              </label>

              <label>
                Category

                <select
                  value={
                    newTicket.category
                  }
                  onChange={(e) =>
                    setNewTicket({
                      ...newTicket,
                      category:
                        e.target.value,
                    })
                  }
                >
                  <option>
                    Technical
                  </option>

                  <option>
                    Billing
                  </option>

                  <option>
                    Account
                  </option>

                  <option>
                    General
                  </option>
                </select>
              </label>

              <label>
                Priority

                <select
                  value={
                    newTicket.priority
                  }
                  onChange={(e) =>
                    setNewTicket({
                      ...newTicket,
                      priority:
                        e.target.value,
                    })
                  }
                >
                  <option>
                    High
                  </option>

                  <option>
                    Medium
                  </option>

                  <option>
                    Low
                  </option>
                </select>
              </label>

              <div
                style={{
                  display: "flex",
                  gap: "10px",
                  marginTop: "20px",
                }}
              >

                <button
                  type="button"
                  className="outline-button"
                  onClick={() =>
                    setShowTicketForm(
                      false
                    )
                  }
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button"
                >
                  Create Ticket
                </button>

              </div>

            </form>

          </div>

        </div>
      )}

    </div>
  );
}

export default Workspace;
