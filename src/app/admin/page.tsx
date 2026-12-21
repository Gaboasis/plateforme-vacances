"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Settings,
  CheckCircle,
  XCircle,
  Clock,
  Calendar,
  Save,
  Plus,
  Trash2,
  Users,
  Stethoscope,
  ScrollText,
  LogIn,
  ArrowLeftRight,
  Ban,
  Wallet,
} from "lucide-react";
import type {
  VacationRequest,
  VacationRules,
  Educator,
  SickLeaveReport,
  ActivityAuditLogEntry,
  DayOffSwapRequest,
} from "@/types";
import { isoWeekdayLabel } from "@/lib/weekday-fr";
import { getAllBiWeekRanges } from "@/lib/biweek";
import { isDemoEducatorId } from "@/lib/demo-educator";
import { RequestMetaDates } from "@/components/RequestMetaDates";
import { VacationInitialRequestLabel } from "@/components/VacationInitialRequestLabel";
import {
  accountingChangeTypeLabel,
  parseAccountingAuditDetail,
} from "@/lib/journal-audit";
import { ACCOUNTING_AUDIT_ACTIONS, AUDIT_ACTIONS } from "@/lib/store";

const defaultRules: Partial<VacationRules> = {
  minQualifiedPresent: 1,
  minNonQualifiedPresent: 0,
  seniorityPriorityEnabled: true,
  biWeekRules: Array(26).fill(null),
};

export default function AdminPage() {
  const [requests, setRequests] = useState<VacationRequest[]>([]);
  const [sickReports, setSickReports] = useState<SickLeaveReport[]>([]);
  const [rules, setRules] = useState<VacationRules | null>(null);
  const [educatorsList, setEducatorsList] = useState<Educator[]>([]);
  const [loading, setLoading] = useState(true);
  const [requestsLoadError, setRequestsLoadError] = useState<string | null>(
    null
  );
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "success" | "error">("idle");
  const router = useRouter();
  const pathname = usePathname();
  const inboxOnly = Boolean(pathname?.includes("/bureau-demandes"));
  const [saveError, setSaveError] = useState<string>("");
  const [activeTab, setActiveTab] = useState<
    | "requests"
    | "sickness"
    | "dayoff"
    | "audit"
    | "accountingAudit"
    | "logins"
    | "rules"
    | "educators"
  >("requests");
  const [auditLogs, setAuditLogs] = useState<ActivityAuditLogEntry[]>([]);
  const [accountingAuditLogs, setAccountingAuditLogs] = useState<
    ActivityAuditLogEntry[]
  >([]);
  const [loginLogs, setLoginLogs] = useState<ActivityAuditLogEntry[]>([]);
  const [dayOffSwaps, setDayOffSwaps] = useState<DayOffSwapRequest[]>([]);
  const [comptaTraceJournalFilter, setComptaTraceJournalFilter] = useState("");
  const [isFullAdminSession, setIsFullAdminSession] = useState(false);
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);
  const [expandedLoginId, setExpandedLoginId] = useState<string | null>(null);
  const [newBlackoutDate, setNewBlackoutDate] = useState("");
  const [passwordEditFor, setPasswordEditFor] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [cancelVacationModal, setCancelVacationModal] = useState<{
    id: string;
    educatorName: string;
  } | null>(null);
  const [cancelVacationMessage, setCancelVacationMessage] = useState("");
  const [appealReviewModal, setAppealReviewModal] = useState<{
    id: string;
    educatorName: string;
    decision: "accepted" | "rejected";
  } | null>(null);
  const [appealReviewMessage, setAppealReviewMessage] = useState("");
  const [addEducatorForm, setAddEducatorForm] = useState({
    id: "",
    name: "",
    email: "",
    seniorityRank: "",
    isQualified: true,
    password: "",
  });
  const [addEducatorError, setAddEducatorError] = useState("");
  const [addingEducator, setAddingEducator] = useState(false);

  useEffect(() => {
    try {
      const u = JSON.parse(
        sessionStorage.getItem("user") || "{}"
      ) as { role?: string };
      setIsFullAdminSession(u?.role === "admin");
    } catch {
      setIsFullAdminSession(false);
    }
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        if (inboxOnly) {
          const [reqsRes, sickRes, swapRes] = await Promise.all([
            fetch("/api/requests"),
            fetch("/api/sick-leaves"),
            fetch("/api/day-off-swaps?all=1"),
          ]);
          let reqs: VacationRequest[] = [];
          if (reqsRes.ok) {
            const raw = await reqsRes.json();
            reqs = Array.isArray(raw) ? raw : [];
            setRequestsLoadError(null);
          } else {
            const errBody = await reqsRes.json().catch(() => ({}));
            const msg =
              typeof errBody?.error === "string"
                ? errBody.error
                : `Chargement des demandes impossible (erreur ${reqsRes.status}). Souvent : base non à jour (exécutez « npx prisma db push » sur le serveur) ou DATABASE_URL incorrect.`;
            setRequestsLoadError(msg);
          }
          const sick = sickRes.ok ? await sickRes.json() : [];
          const swaps = swapRes.ok ? await swapRes.json() : [];
          setRequests(reqs);
          setSickReports(Array.isArray(sick) ? sick : []);
          setRules(null);
          setEducatorsList([]);
          setAuditLogs([]);
          setAccountingAuditLogs([]);
          setLoginLogs([]);
          setDayOffSwaps(Array.isArray(swaps) ? swaps : []);
        } else {
        const [
          reqsRes,
          sickRes,
          rulesRes,
          eduRes,
          auditRes,
          accountingAuditRes,
          loginRes,
          swapRes,
        ] = await Promise.all([
          fetch("/api/requests"),
          fetch("/api/sick-leaves"),
          fetch("/api/rules"),
          fetch("/api/educators"),
          fetch("/api/audit-logs"),
          fetch("/api/audit-logs?accountingOnly=1&limit=500"),
          fetch("/api/audit-logs?loginOnly=1&limit=500"),
          fetch("/api/day-off-swaps?all=1"),
        ]);
        let reqs: VacationRequest[] = [];
        if (reqsRes.ok) {
          const raw = await reqsRes.json();
          reqs = Array.isArray(raw) ? raw : [];
          setRequestsLoadError(null);
        } else {
          const errBody = await reqsRes.json().catch(() => ({}));
          const msg =
            typeof errBody?.error === "string"
              ? errBody.error
              : `Chargement des demandes impossible (erreur ${reqsRes.status}). Souvent : base non à jour (exécutez « npx prisma db push » sur le serveur) ou DATABASE_URL incorrect.`;
          setRequestsLoadError(msg);
        }
        const sick = sickRes.ok ? await sickRes.json() : [];
        const r = rulesRes.ok ? await rulesRes.json() : null;
        const edu = eduRes.ok ? await eduRes.json() : [];
        const audit = auditRes.ok ? await auditRes.json() : [];
        const accountingAudit = accountingAuditRes.ok
          ? await accountingAuditRes.json()
          : [];
        const logins = loginRes.ok ? await loginRes.json() : [];
        const swaps = swapRes.ok ? await swapRes.json() : [];
        setRequests(reqs);
        setSickReports(Array.isArray(sick) ? sick : []);
        setRules(
          r
            ? {
                ...defaultRules,
                ...r,
        biWeekRules:
          r.biWeekRules && Array.isArray(r.biWeekRules)
            ? [...r.biWeekRules]
            : Array(52).fill(null),
              }
            : null
        );
        setEducatorsList(Array.isArray(edu) ? edu : []);
        setAuditLogs(Array.isArray(audit) ? audit : []);
        setAccountingAuditLogs(
          Array.isArray(accountingAudit) ? accountingAudit : []
        );
        setLoginLogs(Array.isArray(logins) ? logins : []);
        setDayOffSwaps(Array.isArray(swaps) ? swaps : []);
        }
      } catch {
        setRequests([]);
        setRequestsLoadError(
          "Erreur réseau ou serveur lors du chargement des demandes."
        );
        setSickReports([]);
        setRules(null);
        setEducatorsList([]);
        setAuditLogs([]);
        setAccountingAuditLogs([]);
        setLoginLogs([]);
        setDayOffSwaps([]);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [inboxOnly, pathname]);

  useEffect(() => {
    if (!inboxOnly) return;
    if (
      activeTab === "audit" ||
      activeTab === "accountingAudit" ||
      activeTab === "logins" ||
      activeTab === "rules" ||
      activeTab === "educators"
    ) {
      setActiveTab("requests");
    }
  }, [inboxOnly, activeTab]);

  const getStaffActorId = (): string | null => {
    if (typeof window === "undefined") return null;
    try {
      const u = JSON.parse(
        sessionStorage.getItem("user") || "{}"
      ) as { id?: string };
      return typeof u.id === "string" ? u.id : null;
    } catch {
      return null;
    }
  };

  const handleSaveRules = async () => {
    if (!rules) return;
    setSaving(true);
    setSaveStatus("idle");
    setSaveError("");
    try {
      const actor = getStaffActorId();
      if (!actor) {
        setSaving(false);
        setSaveStatus("error");
        setSaveError("Session introuvable.");
        return;
      }
      const payload = {
        ...rules,
        blackoutDates: rules.blackoutDates ?? [],
        biWeekRules: (() => {
          const arr = Array.isArray(rules.biWeekRules)
            ? [...rules.biWeekRules]
            : [];
          const padded = arr.slice(0, 52);
          while (padded.length < 52) padded.push(null);
          return padded;
        })(),
      };
      const res = await fetch("/api/rules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, _actorEducatorId: actor }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setRules(data);
        setSaveStatus("success");
        setTimeout(() => setSaveStatus("idle"), 3000);
      } else {
        setSaveStatus("error");
        setSaveError(data.error || `Erreur ${res.status}`);
      }
    } catch (err) {
      setSaveStatus("error");
      setSaveError(err instanceof Error ? err.message : "Erreur de connexion");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateRequestStatus = async (
    id: string,
    status: VacationRequest["status"],
    rejectionReason?: string
  ) => {
    const actor = getStaffActorId();
    if (!actor) {
      alert("Session introuvable. Reconnectez-vous.");
      return;
    }
    const res = await fetch(`/api/requests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, rejectionReason, actorEducatorId: actor }),
    });
    const updated = res.ok ? await res.json() : null;
    if (updated) {
      setRequests((prev) =>
        prev.map((r) => (r.id === id ? updated : r))
      );
    } else {
      setRequests((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                status,
                rejectionReason: rejectionReason || r.rejectionReason,
                reviewedAt: new Date().toISOString(),
                appealReviewedAt:
                  r.urgentAppealReason && !r.appealReviewedAt
                    ? new Date().toISOString()
                    : r.appealReviewedAt,
              }
            : r
        )
      );
    }
  };

  const handleRejectCancellationPending = async (id: string) => {
    const actor = getStaffActorId();
    if (!actor) {
      alert("Session introuvable. Reconnectez-vous.");
      return;
    }
    const res = await fetch(`/api/requests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clearCancellationPending: true,
        actorEducatorId: actor,
      }),
    });
    const updated = res.ok ? await res.json() : null;
    if (updated) {
      setRequests((prev) =>
        prev.map((r) => (r.id === id ? updated : r))
      );
    }
  };

  const submitAdminCancelVacation = async () => {
    if (!cancelVacationModal) return;
    const msg = cancelVacationMessage.trim();
    if (!msg) {
      alert("Saisissez un message pour l’employé·e.");
      return;
    }
    const actor = getStaffActorId();
    if (!actor) {
      alert("Session introuvable. Reconnectez-vous.");
      return;
    }
    const res = await fetch(`/api/requests/${cancelVacationModal.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "cancelled",
        adminCancellationReason: msg,
        actorEducatorId: actor,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setRequests((prev) =>
        prev.map((r) => (r.id === cancelVacationModal.id ? data : r))
      );
      setCancelVacationModal(null);
      setCancelVacationMessage("");
    } else {
      alert(
        typeof data.error === "string" ? data.error : "Annulation impossible."
      );
    }
  };

  const submitAppealReview = async () => {
    if (!appealReviewModal) return;
    const msg = appealReviewMessage.trim();
    if (!msg) {
      alert("Saisissez un message pour l’employé·e.");
      return;
    }
    const actor = getStaffActorId();
    if (!actor) {
      alert("Session introuvable. Reconnectez-vous.");
      return;
    }
    const res = await fetch(`/api/requests/${appealReviewModal.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: appealReviewModal.decision,
        adminAppealMessage: msg,
        actorEducatorId: actor,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setRequests((prev) =>
        prev.map((r) => (r.id === appealReviewModal.id ? data : r))
      );
      setAppealReviewModal(null);
      setAppealReviewMessage("");
    } else {
      alert(
        typeof data.error === "string" ? data.error : "Décision impossible."
      );
    }
  };

  const getAdminFromSession = (): { id: string } | null => {
    if (typeof window === "undefined") return null;
    try {
      const raw = sessionStorage.getItem("user");
      if (!raw) return null;
      const u = JSON.parse(raw) as { id?: string; role?: string };
      if (u.role === "admin" && u.id) return { id: u.id };
    } catch {
      /* ignore */
    }
    return null;
  };

  const isEducatorProfileActive = (
    educatorId: string,
    educatorName: string
  ): boolean =>
    educatorsList.some(
      (e) => e.id === educatorId && e.name === educatorName
    );

  const handleArchiveDepartedEducator = async (
    educatorId: string,
    educatorName: string
  ) => {
    const actor = getStaffActorId();
    if (!actor) {
      alert("Session admin introuvable. Reconnectez-vous.");
      return;
    }
    if (
      !window.confirm(
        `Archiver le compte de ${educatorName} ?\n\n` +
          "• Elle ne pourra plus se connecter\n" +
          "• Ses congés, déclarations maladie et échanges seront conservés sous le compte admin (son nom restera visible)\n" +
          "• Les échanges en attente vers elle seront annulés\n\n" +
          "Action irréversible."
      )
    ) {
      return;
    }
    const res = await fetch("/api/admin/archive-educator", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fromEducatorId: educatorId,
        _actorEducatorId: actor,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setEducatorsList((prev) => prev.filter((e) => e.id !== educatorId));
      const totalSwaps =
        (data.dayOffSwapsAsRequester ?? 0) + (data.dayOffSwapsAsAccepter ?? 0);
      alert(
        `Compte archivé.\n` +
          `${data.vacationRequests ?? 0} congé(s), ` +
          `${data.sickLeaveReports ?? 0} maladie(s), ` +
          `${totalSwaps} échange(s) conservés (nom : ${educatorName}).`
      );
      const [reqRes, sickRes, swapRes] = await Promise.all([
        fetch("/api/requests"),
        fetch("/api/sick-leaves"),
        fetch("/api/day-off-swaps?all=1"),
      ]);
      if (reqRes.ok) setRequests(await reqRes.json());
      if (sickRes.ok) setSickReports(await sickRes.json());
      if (swapRes.ok) setDayOffSwaps(await swapRes.json());
    } else {
      alert(typeof data.error === "string" ? data.error : "Archivage impossible.");
    }
  };

  const handleAddEducator = async () => {
    const actor = getStaffActorId();
    if (!actor) {
      setAddEducatorError("Session admin introuvable.");
      return;
    }
    setAddingEducator(true);
    setAddEducatorError("");
    try {
      const res = await fetch("/api/educators", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: addEducatorForm.id.trim().toLowerCase(),
          name: addEducatorForm.name.trim(),
          email: addEducatorForm.email.trim(),
          role: "educatrice",
          seniorityRank: addEducatorForm.seniorityRank.trim() || undefined,
          isQualified: addEducatorForm.isQualified,
          password: addEducatorForm.password,
          _actorEducatorId: actor,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setEducatorsList((prev) => [...prev, data]);
        setAddEducatorForm({
          id: "",
          name: "",
          email: "",
          seniorityRank: "",
          isQualified: true,
          password: "",
        });
        alert(
          `Compte créé pour ${data.name}. Communiquez-lui son mot de passe initial.`
        );
      } else {
        setAddEducatorError(
          typeof data.error === "string" ? data.error : "Création impossible."
        );
      }
    } catch {
      setAddEducatorError("Erreur de connexion.");
    } finally {
      setAddingEducator(false);
    }
  };

  const handleDeleteVacationPermanently = async (requestId: string) => {
    const admin = getAdminFromSession();
    if (!admin) {
      alert("Session admin introuvable. Reconnectez-vous.");
      return;
    }
    if (
      !window.confirm(
        "Supprimer définitivement cette demande ? Elle disparaîtra pour l’employé·e et dans cette liste. Action irréversible."
      )
    ) {
      return;
    }
    const res = await fetch(`/api/requests/${requestId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminId: admin.id }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
    } else {
      alert(typeof data.error === "string" ? data.error : "Suppression impossible");
    }
  };

  const handleDeleteSickReportPermanently = async (reportId: string) => {
    const admin = getAdminFromSession();
    if (!admin) {
      alert("Session admin introuvable. Reconnectez-vous.");
      return;
    }
    if (
      !window.confirm(
        "Supprimer définitivement cette déclaration maladie ? Elle disparaîtra pour l’employé·e et dans cette liste. Action irréversible."
      )
    ) {
      return;
    }
    const res = await fetch(`/api/sick-leaves/${reportId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminId: admin.id }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setSickReports((prev) => prev.filter((r) => r.id !== reportId));
    } else {
      alert(typeof data.error === "string" ? data.error : "Suppression impossible");
    }
  };

  const handleApproveDayOffSwap = async (swapId: string) => {
    const actor = getStaffActorId();
    if (!actor) {
      alert("Session introuvable. Reconnectez-vous.");
      return;
    }
    if (
      !window.confirm(
        "Valider définitivement cet échange après vérification du ratio qualifiées / non qualifiées ?"
      )
    ) {
      return;
    }
    const res = await fetch(`/api/day-off-swaps/${swapId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "approve", actorEducatorId: actor }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setDayOffSwaps((prev) =>
        prev.map((s) => (s.id === swapId ? (data as DayOffSwapRequest) : s))
      );
    } else {
      alert(typeof data.error === "string" ? data.error : "Validation impossible");
    }
  };

  const handleRejectDayOffSwapAdmin = async (swapId: string) => {
    const actor = getStaffActorId();
    if (!actor) {
      alert("Session introuvable. Reconnectez-vous.");
      return;
    }
    if (
      !window.confirm(
        "Refuser cette acceptation et remettre la demande en attente d’une autre collègue ?"
      )
    ) {
      return;
    }
    const res = await fetch(`/api/day-off-swaps/${swapId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reject", actorEducatorId: actor }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setDayOffSwaps((prev) =>
        prev.map((s) => (s.id === swapId ? (data as DayOffSwapRequest) : s))
      );
    } else {
      alert(typeof data.error === "string" ? data.error : "Refus impossible");
    }
  };

  const handleDeleteDayOffSwapPermanently = async (swapId: string) => {
    const admin = getAdminFromSession();
    if (!admin) {
      alert("Session admin introuvable. Reconnectez-vous.");
      return;
    }
    if (
      !window.confirm(
        "Supprimer définitivement cette demande d’échange de jour ? Elle disparaîtra pour les employé·es et dans cette liste. Action irréversible."
      )
    ) {
      return;
    }
    const res = await fetch(`/api/day-off-swaps/${swapId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminId: admin.id }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setDayOffSwaps((prev) => prev.filter((s) => s.id !== swapId));
    } else {
      alert(typeof data.error === "string" ? data.error : "Suppression impossible");
    }
  };

  const addBlackoutDate = () => {
    if (!newBlackoutDate || !rules) return;
    if (rules.blackoutDates.includes(newBlackoutDate)) return;
    setRules({
      ...rules,
      blackoutDates: [...rules.blackoutDates, newBlackoutDate].sort(),
    });
    setNewBlackoutDate("");
  };

  const removeBlackoutDate = (date: string) => {
    if (!rules) return;
    setRules({
      ...rules,
      blackoutDates: rules.blackoutDates.filter((d) => d !== date),
    });
  };

  const safeFormatDate = (dateStr: string) => {
    if (!dateStr || typeof dateStr !== "string") return "—";
    try {
      return format(parseISO(dateStr), "d MMM yyyy", { locale: fr });
    } catch {
      return dateStr;
    }
  };

  const safeFormatDateTime = (dateStr: string) => {
    if (!dateStr || typeof dateStr !== "string") return "—";
    try {
      return format(parseISO(dateStr), "d MMM yyyy HH:mm", { locale: fr });
    } catch {
      return dateStr;
    }
  };

  const auditActionLabel = (action: string) => {
    switch (action) {
      case "vacation_request_submitted":
        return "Soumission congés";
      case "sick_leave_submitted":
        return "Déclaration maladie";
      case "vacation_urgent_appeal_submitted":
        return "Urgence motivée";
      case "user_login_success":
        return "Connexion";
      case "day_off_swap_confirmed":
        return "Échange journée confirmé";
      case "vacation_cancelled_by_employee":
        return "Congé annulé (employé)";
      case "vacation_cancellation_admin_requested":
        return "Demande d’annulation (admin)";
      case "vacation_cancelled_by_admin":
        return "Congé annulé (admin)";
      case "vacation_deleted_by_admin":
        return "Demande supprimée (admin)";
      case "sick_leave_deleted_by_admin":
        return "Maladie supprimée (admin)";
      case "day_off_swap_deleted_by_admin":
        return "Échange de jour supprimé (admin)";
      case "accounting_journal_line_changed":
        return "Comptabilité — ligne modifiée";
      case "accounting_journal_day_deleted":
        return "Comptabilité — journée supprimée";
      case "accounting_config_changed":
        return "Comptabilité — paramètres";
      case "accounting_petty_cash":
        return "Comptabilité — petite caisse";
      case "accounting_weekly_schedule":
        return "Comptabilité — horaire PDF";
      case "accounting_educator_pay":
        return "Comptabilité — fiche paie";
      default:
        return action;
    }
  };

  const roleLabelFr = (role: string) => {
    switch (role) {
      case "educatrice":
        return "Éducatrice";
      case "admin":
        return "Administration";
      case "cuisiniere":
        return "Cuisinière";
      case "entretien":
        return "Entretien";
      case "secretaire":
        return "Secrétaire";
      default:
        return role;
    }
  };

  const parseLoginDetail = (detail?: string | null) => {
    if (!detail) return { role: "", email: "" };
    try {
      const o = JSON.parse(detail) as { role?: string; email?: string };
      return {
        role: typeof o.role === "string" ? o.role : "",
        email: typeof o.email === "string" ? o.email : "",
      };
    } catch {
      return { role: "", email: "" };
    }
  };

  const accountingActionSet = new Set<string>(ACCOUNTING_AUDIT_ACTIONS);
  const traceabilityLogs = auditLogs.filter(
    (row) =>
      row.action !== "user_login_success" &&
      !accountingActionSet.has(row.action)
  );

  const shortenUserAgent = (ua?: string | null, max = 72) => {
    if (!ua) return "—";
    const s = ua.trim();
    return s.length <= max ? s : `${s.slice(0, max - 1)}…`;
  };

  const StatusBadge = ({ status }: { status: VacationRequest["status"] }) => {
    if (status === "accepted")
      return (
        <span className="badge-accepted flex items-center gap-1">
          <CheckCircle className="h-3.5 w-3.5" /> Acceptée
        </span>
      );
    if (status === "rejected")
      return (
        <span className="badge-rejected flex items-center gap-1">
          <XCircle className="h-3.5 w-3.5" /> Refusée
        </span>
      );
    if (status === "cancelled")
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-800">
          <Ban className="h-3.5 w-3.5" /> Annulée
        </span>
      );
    return (
      <span className="badge-pending flex items-center gap-1">
        <Clock className="h-3.5 w-3.5" /> En attente
      </span>
    );
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
      </div>
    );
  }

  const requestsExcludingDemo = requests.filter((r) => !isDemoEducatorId(r.educatorId));

  const pendingCount = requestsExcludingDemo.filter((r) => r.status === "pending").length;
  const dayOffSwapPendingAdminCount = dayOffSwaps.filter(
    (s) => s.status === "pending_admin"
  ).length;

  const accountingAuditLogsFiltered = accountingAuditLogs.filter((row) => {
    const q = comptaTraceJournalFilter.trim();
    if (!q) return true;
    const parsed = parseAccountingAuditDetail(row.detail);
  const day = parsed?.journalDate ?? "";
    return day.includes(q) || row.educatorName.toLowerCase().includes(q.toLowerCase());
  });
  const appealPendingCount = requestsExcludingDemo.filter(
    (r) =>
      r.status === "rejected" &&
      r.urgentAppealReason &&
      !r.appealReviewedAt
  ).length;

  /** Demandes regroupées par auteur (id + nom pour conserver les dossiers archivés). */
  const requestsByEducator = (() => {
    const map = new Map<string, VacationRequest[]>();
    for (const r of requests) {
      const key = `${r.educatorId}\0${r.educatorName}`;
      const arr = map.get(key);
      if (arr) arr.push(r);
      else map.set(key, [r]);
    }
    return Array.from(map.entries())
      .map(([, reqs]) => ({
        educatorId: reqs[0]?.educatorId ?? "",
        educatorName: reqs[0]?.educatorName ?? "",
        requests: [...reqs].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
      }))
      .sort((a, b) =>
        a.educatorName.localeCompare(b.educatorName, "fr", {
          sensitivity: "base",
        })
      );
  })();

  const sickReportsByEducator = (() => {
    const map = new Map<string, SickLeaveReport[]>();
    for (const s of sickReports) {
      const key = `${s.educatorId}\0${s.educatorName}`;
      const arr = map.get(key);
      if (arr) arr.push(s);
      else map.set(key, [s]);
    }
    return Array.from(map.entries())
      .map(([, items]) => ({
        educatorId: items[0]?.educatorId ?? "",
        educatorName: items[0]?.educatorName ?? "",
        reports: [...items].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        ),
      }))
      .sort((a, b) =>
        a.educatorName.localeCompare(b.educatorName, "fr", {
          sensitivity: "base",
        })
      );
  })();

  return (
    <>
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-800">
          {inboxOnly ? "Bureau des demandes" : "Administration"}
        </h1>
        <p className="mt-1 text-sm sm:text-base text-slate-500">
          {inboxOnly
            ? "Traitez les demandes de congés, maladie et échanges de jour."
            : "Gérez les demandes de congés et configurez les règles"}
        </p>
      </div>

      {(pendingCount > 0 || appealPendingCount > 0) && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 sm:p-4">
          <p className="font-medium text-amber-800">
            ⚠️ {pendingCount > 0 && `${pendingCount} demande${pendingCount > 1 ? "s" : ""} en attente`}
            {pendingCount > 0 && appealPendingCount > 0 && " • "}
            {appealPendingCount > 0 && `${appealPendingCount} urgence${appealPendingCount > 1 ? "s" : ""} motivée${appealPendingCount > 1 ? "s" : ""} à traiter`}
          </p>
          <p className="mt-1 text-sm text-amber-700">
            {pendingCount > 0 && "Ces demandes concernent la dernière place autorisée. "}
            {appealPendingCount > 0 &&
              (isFullAdminSession
                ? "Des éducatrices ont soumis une raison d'urgence. Acceptez ou refusez depuis l'onglet Demandes."
                : "Des urgences motivées sont en attente — seul l'administrateur peut les accepter ou les refuser.")}
            {appealPendingCount === 0 && "Acceptez ou refusez depuis l'onglet Demandes."}
          </p>
          <button
            onClick={() => setActiveTab("requests")}
            className="mt-3 text-sm font-medium text-amber-800 underline hover:no-underline"
          >
            Voir les demandes →
          </button>
        </div>
      )}

      {/* Tabs — flex-wrap pour que « Connexions » etc. restent visibles sans défilement horizontal */}
      <div className="flex flex-wrap gap-x-2 gap-y-1 border-b border-slate-200 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-px">
        <button
          onClick={() => setActiveTab("requests")}
          className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === "requests"
              ? "border-primary-500 text-primary-600"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <Calendar className="h-4 w-4" />
          Demandes ({requests.length})
          {(pendingCount > 0 || appealPendingCount > 0) && (
            <span className="ml-1 rounded-full bg-amber-500 px-2 py-0.5 text-xs font-medium text-white">
              {pendingCount + appealPendingCount} à traiter
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab("sickness")}
          className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === "sickness"
              ? "border-rose-500 text-rose-700"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <Stethoscope className="h-4 w-4" />
          Maladie ({sickReports.length})
        </button>
        <button
          onClick={() => setActiveTab("dayoff")}
          className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === "dayoff"
              ? "border-indigo-500 text-indigo-700"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <ArrowLeftRight className="h-4 w-4" />
          Échanges jour ({dayOffSwaps.length})
          {dayOffSwapPendingAdminCount > 0 && (
            <span className="ml-1 rounded-full bg-indigo-600 px-2 py-0.5 text-xs font-medium text-white">
              {dayOffSwapPendingAdminCount} à valider
            </span>
          )}
        </button>
        {!inboxOnly && (
        <button
          onClick={() => setActiveTab("audit")}
          className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === "audit"
              ? "border-slate-600 text-slate-800"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <ScrollText className="h-4 w-4" />
          Traçabilité
        </button>
        )}
        {!inboxOnly && (
        <button
          onClick={() => setActiveTab("accountingAudit")}
          className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === "accountingAudit"
              ? "border-emerald-600 text-emerald-800"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <Wallet className="h-4 w-4" />
          Compta — trace ({accountingAuditLogs.length})
        </button>
        )}
        {!inboxOnly && (
        <button
          onClick={() => setActiveTab("logins")}
          className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === "logins"
              ? "border-indigo-500 text-indigo-700"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <LogIn className="h-4 w-4" />
          Connexions ({loginLogs.length})
        </button>
        )}
        {!inboxOnly && (
        <button
          onClick={() => setActiveTab("rules")}
          className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === "rules"
              ? "border-primary-500 text-primary-600"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <Settings className="h-4 w-4" />
          Règles
        </button>
        )}
        {!inboxOnly && (
        <button
          onClick={() => setActiveTab("educators")}
          className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
            activeTab === "educators"
              ? "border-primary-500 text-primary-600"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          <Users className="h-4 w-4" />
          Éducatrices
        </button>
        )}
        {!inboxOnly && (
          <Link
            href="/admin/comptabilite"
            className="flex shrink-0 items-center gap-2 border-b-2 border-transparent px-4 py-3 text-sm font-medium text-emerald-700 hover:text-emerald-800 hover:border-emerald-300 whitespace-nowrap"
          >
            <Wallet className="h-4 w-4" />
            Comptabilité
          </Link>
        )}
      </div>

      {activeTab === "requests" && (
        <div className="space-y-4">
          {requestsLoadError && (
            <div
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
              role="alert"
            >
              <p className="font-medium">Les demandes de congé n’ont pas pu être chargées</p>
              <p className="mt-1 text-rose-800">{requestsLoadError}</p>
            </div>
          )}
          {!requestsLoadError && requests.length === 0 && (
            <div className="card text-center py-16">
              <Calendar className="mx-auto h-14 w-14 text-slate-300" />
              <p className="mt-4 text-slate-600">Aucune demande pour le moment</p>
            </div>
          )}
          {!requestsLoadError && requests.length > 0 && (
            <div className="space-y-6">
              {requestsByEducator.map((group) => {
                const edu = educatorsList.find(
                  (e) =>
                    e.id === group.educatorId && e.name === group.educatorName
                );
                return (
                  <div
                    key={`${group.educatorId}-${group.educatorName}`}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                  >
                    <div className="border-b border-slate-200 bg-gradient-to-r from-slate-100 to-primary-50/40 px-4 py-3 sm:px-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-display text-base font-semibold text-slate-800">
                          {group.educatorName}
                          {!isEducatorProfileActive(
                            group.educatorId,
                            group.educatorName
                          ) && (
                            <span className="ml-2 text-xs font-normal text-slate-500">
                              (données archivées)
                            </span>
                          )}
                          {edu?.seniorityRank != null && (
                            <span className="ml-2 text-sm font-normal text-slate-500">
                              (ancienneté : rang {edu.seniorityRank})
                            </span>
                          )}
                        </h3>
                        <span className="text-xs font-medium text-slate-500">
                          {group.requests.length} demande
                          {group.requests.length > 1 ? "s" : ""}
                        </span>
                      </div>
                    </div>
                    <div className="divide-y divide-slate-100 p-2 sm:p-3 space-y-0">
                      {group.requests.map((req) => (
                        <div
                          key={req.id}
                          className="card-hover flex flex-col gap-4 p-3 sm:p-5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-slate-800">
                              {safeFormatDate(req.startDate)} —{" "}
                              {safeFormatDate(req.endDate)}
                            </p>
                            <VacationInitialRequestLabel req={req} />
                            {req.reason && (
                              <p className="mt-1 text-sm text-slate-500">{req.reason}</p>
                            )}
                            {req.status === "rejected" && req.rejectionReason && (
                              <p className="mt-2 text-sm text-rose-600">
                                {req.rejectionReason}
                              </p>
                            )}
                            {req.status === "rejected" &&
                              req.urgentAppealReason &&
                              !req.appealReviewedAt && (
                                <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                                  <p className="text-xs font-medium text-amber-800 mb-1">
                                    Urgence motivée :
                                  </p>
                                  <p className="text-sm text-amber-900">
                                    {req.urgentAppealReason}
                                  </p>
                                </div>
                              )}
                            {req.status === "accepted" && req.cancellationPendingAt && (
                              <div className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                                L&apos;employé demande d&apos;annuler ce congé
                                (délai employé dépassé). Approuver = annuler le
                                congé ; refuser = la demande reste acceptée.
                              </div>
                            )}
                            {req.appealReviewedAt && req.adminAppealMessage && (
                              <div
                                className={`mt-3 rounded-lg border p-3 text-sm ${
                                  req.status === "accepted"
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                                    : "border-rose-200 bg-rose-50 text-rose-950"
                                }`}
                              >
                                <p className="text-xs font-medium uppercase tracking-wide opacity-80">
                                  Message envoyé à l&apos;employé·e (urgence
                                  motivée)
                                </p>
                                <p className="mt-1 whitespace-pre-wrap">
                                  {req.adminAppealMessage}
                                </p>
                              </div>
                            )}
                            <RequestMetaDates req={req} />
                            {req.status === "cancelled" &&
                              req.adminCancellationReason && (
                                <div className="mt-3 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-950">
                                  <p className="text-xs font-medium uppercase tracking-wide text-sky-800">
                                    Message envoyé à l&apos;employé·e
                                  </p>
                                  <p className="mt-1 whitespace-pre-wrap">
                                    {req.adminCancellationReason}
                                  </p>
                                </div>
                              )}
                          </div>
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-2 shrink-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusBadge status={req.status} />
                              {req.legacyImport && (
                                <span
                                  className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-600"
                                  title="Congé approuvé avant la plateforme (compté comme les autres pour les règles)"
                                >
                                  Avant plateforme
                                </span>
                              )}
                            </div>
                            {req.status === "accepted" && req.cancellationPendingAt && (
                              <div className="flex gap-2 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCancelVacationMessage("");
                                    setCancelVacationModal({
                                      id: req.id,
                                      educatorName: req.educatorName,
                                    });
                                  }}
                                  className="rounded-lg bg-slate-800 px-4 py-2.5 sm:py-1.5 text-sm font-medium text-white hover:bg-slate-900 touch-manipulation min-h-[44px] sm:min-h-0"
                                >
                                  Approuver l&apos;annulation
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRejectCancellationPending(req.id)
                                  }
                                  className="rounded-lg bg-emerald-100 px-4 py-2.5 sm:py-1.5 text-sm font-medium text-emerald-800 hover:bg-emerald-200 touch-manipulation min-h-[44px] sm:min-h-0"
                                >
                                  Refuser (garder le congé)
                                </button>
                              </div>
                            )}
                            {req.status === "accepted" && !req.cancellationPendingAt && (
                              <button
                                type="button"
                                onClick={() => {
                                  setCancelVacationMessage("");
                                  setCancelVacationModal({
                                    id: req.id,
                                    educatorName: req.educatorName,
                                  });
                                }}
                                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 sm:py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 touch-manipulation min-h-[44px] sm:min-h-0"
                              >
                                Annuler ce congé (admin)
                              </button>
                            )}
                            {req.status === "pending" && (
                              <div className="flex gap-2 flex-wrap">
                                <button
                                  onClick={() =>
                                    handleUpdateRequestStatus(req.id, "accepted")
                                  }
                                  className="rounded-lg bg-emerald-100 px-4 py-2.5 sm:py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-200 touch-manipulation min-h-[44px] sm:min-h-0"
                                >
                                  Accepter
                                </button>
                                <button
                                  onClick={() =>
                                    handleUpdateRequestStatus(
                                      req.id,
                                      "rejected",
                                      "Refusé par l'administration"
                                    )
                                  }
                                  className="rounded-lg bg-rose-100 px-4 py-2.5 sm:py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-200 touch-manipulation min-h-[44px] sm:min-h-0"
                                >
                                  Refuser
                                </button>
                              </div>
                            )}
                            {req.status === "rejected" &&
                              req.urgentAppealReason &&
                              !req.appealReviewedAt &&
                              !isFullAdminSession && (
                                <p className="text-sm text-amber-900 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
                                  Urgence motivée en attente — décision réservée à
                                  l&apos;administrateur (pas au bureau / compta).
                                </p>
                              )}
                            {req.status === "rejected" &&
                              req.urgentAppealReason &&
                              !req.appealReviewedAt &&
                              isFullAdminSession && (
                              <div className="flex gap-2 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAppealReviewMessage("");
                                    setAppealReviewModal({
                                      id: req.id,
                                      educatorName: req.educatorName,
                                      decision: "accepted",
                                    });
                                  }}
                                  className="rounded-lg bg-emerald-100 px-4 py-2.5 sm:py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-200 touch-manipulation min-h-[44px] sm:min-h-0"
                                >
                                  Accepter l&apos;urgence
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAppealReviewMessage("");
                                    setAppealReviewModal({
                                      id: req.id,
                                      educatorName: req.educatorName,
                                      decision: "rejected",
                                    });
                                  }}
                                  className="rounded-lg bg-rose-100 px-4 py-2.5 sm:py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-200 touch-manipulation min-h-[44px] sm:min-h-0"
                                >
                                  Refuser l&apos;urgence
                                </button>
                              </div>
                            )}
                            {!inboxOnly && (
                            <button
                              type="button"
                              onClick={() => handleDeleteVacationPermanently(req.id)}
                              className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 sm:py-1.5 text-sm font-medium text-rose-800 hover:bg-rose-100 touch-manipulation min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5"
                            >
                              <Trash2 className="h-4 w-4 shrink-0" />
                              Supprimer définitivement
                            </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "sickness" && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Chaque déclaration est un avis à l&apos;administration (dates,
            détail optionnel, pièce jointe). Aucune règle de congés ne
            s&apos;applique ici.
          </p>
          {sickReports.length === 0 ? (
            <div className="card text-center py-16">
              <Stethoscope className="mx-auto h-14 w-14 text-rose-200" />
              <p className="mt-4 text-slate-600">Aucune déclaration maladie</p>
            </div>
          ) : (
            <div className="space-y-6">
              {sickReportsByEducator.map((group) => {
                const edu = educatorsList.find(
                  (e) =>
                    e.id === group.educatorId && e.name === group.educatorName
                );
                return (
                  <div
                    key={`${group.educatorId}-${group.educatorName}`}
                    className="overflow-hidden rounded-2xl border border-rose-200/80 bg-white shadow-sm"
                  >
                    <div className="border-b border-rose-100 bg-gradient-to-r from-rose-50 to-white px-4 py-3 sm:px-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-display text-base font-semibold text-slate-800 flex items-center gap-2">
                          <Stethoscope className="h-4 w-4 text-rose-600" />
                          {group.educatorName}
                          {!isEducatorProfileActive(
                            group.educatorId,
                            group.educatorName
                          ) && (
                            <span className="text-xs font-normal text-slate-500">
                              (données archivées)
                            </span>
                          )}
                          {edu?.seniorityRank != null && (
                            <span className="text-sm font-normal text-slate-500">
                              (ancienneté : rang {edu.seniorityRank})
                            </span>
                          )}
                        </h3>
                        <span className="text-xs font-medium text-rose-700/80">
                          {group.reports.length} déclaration
                          {group.reports.length > 1 ? "s" : ""}
                        </span>
                      </div>
                    </div>
                    <div className="divide-y divide-rose-50 p-2 sm:p-3">
                      {group.reports.map((s) => (
                        <div
                          key={s.id}
                          className="p-3 sm:p-4 text-sm text-slate-700"
                        >
                          <p className="font-medium text-slate-800">
                            {safeFormatDate(s.startDate)} —{" "}
                            {safeFormatDate(s.endDate)}
                          </p>
                          {s.note && (
                            <p className="mt-2 text-slate-600">{s.note}</p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                            <span>
                              Reçu le{" "}
                              {format(
                                parseISO(s.createdAt),
                                "d MMM yyyy à HH:mm",
                                { locale: fr }
                              )}
                            </span>
                            {s.hasAttachment && (
                              <a
                                href={`/api/sick-leaves/${s.id}/attachment`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-medium text-rose-600 hover:underline"
                              >
                                Billet / document du médecin
                                {s.attachmentName
                                  ? ` : ${s.attachmentName}`
                                  : ""}
                              </a>
                            )}
                            {s.declaredNoAttachment && !s.hasAttachment && (
                              <span className="rounded-md bg-amber-100 px-2 py-0.5 font-medium text-amber-900">
                                Aucun document fourni (indiqué par l&apos;employé)
                              </span>
                            )}
                          </div>
                          {!inboxOnly && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSickReportPermanently(s.id)}
                            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 hover:bg-rose-100 touch-manipulation"
                          >
                            <Trash2 className="h-3.5 w-3.5 shrink-0" />
                            Supprimer définitivement
                          </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === "dayoff" && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Demandes d&apos;échange de journée de congé entre éducatrices. Si
            une qualifiée est acceptée par une non qualifiée, validez le ratio
            avant confirmation. Les lignes confirmées correspondent à un accord
            enregistré (à reporter dans la planification réelle si besoin).
          </p>
          {dayOffSwaps.length === 0 ? (
            <div className="card text-center py-16">
              <ArrowLeftRight className="mx-auto h-14 w-14 text-slate-300" />
              <p className="mt-4 text-slate-600">Aucune demande enregistrée</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-3 sm:px-4">Date</th>
                    <th className="px-3 py-3 sm:px-4">Demandeur</th>
                    <th className="px-3 py-3 sm:px-4">Catégorie</th>
                    <th className="px-3 py-3 sm:px-4">Mode</th>
                    <th className="px-3 py-3 sm:px-4">Statut</th>
                    <th className="px-3 py-3 sm:px-4">Échange</th>
                    <th className="px-3 py-3 sm:px-4 w-32">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dayOffSwaps.map((s) => (
                    <tr key={s.id} className="align-top hover:bg-slate-50/80">
                      <td className="px-3 py-3 sm:px-4 text-slate-600 whitespace-nowrap">
                        {safeFormatDateTime(s.createdAt)}
                      </td>
                      <td className="px-3 py-3 sm:px-4">
                        <span className="font-medium text-slate-800">
                          {s.requesterName}
                        </span>
                        <span className="block text-xs text-slate-500">
                          Son jour : {isoWeekdayLabel(s.requesterOffDay)}
                        </span>
                      </td>
                      <td className="px-3 py-3 sm:px-4 text-slate-700">
                        {s.requesterIsQualified ? "Qualifiée" : "Non qualifiée"}
                      </td>
                      <td className="px-3 py-3 sm:px-4 text-slate-700">
                        {s.mode === "open"
                          ? "Toutes les collègues"
                          : `Vers ${s.targetEducatorName ?? "—"}`}
                      </td>
                      <td className="px-3 py-3 sm:px-4">
                        {s.status === "pending" && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
                            En attente
                          </span>
                        )}
                        {s.status === "pending_admin" && (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-900">
                            À valider (ratio)
                          </span>
                        )}
                        {s.status === "confirmed" && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-900">
                            Confirmé
                          </span>
                        )}
                        {s.status === "cancelled" && (
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">
                            Annulé
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 sm:px-4 text-slate-700">
                        {s.status === "pending_admin" && s.acceptedByName ? (
                          <span>
                            {s.acceptedByName} a accepté (
                            {s.counterpartyOffDay != null
                              ? isoWeekdayLabel(s.counterpartyOffDay)
                              : "—"}
                            ) — validation requise
                          </span>
                        ) : s.status === "confirmed" && s.acceptedByName ? (
                          <span>
                            {s.requesterName} ({isoWeekdayLabel(s.requesterOffDay)}
                            ) ↔ {s.acceptedByName} (
                            {s.counterpartyOffDay != null
                              ? isoWeekdayLabel(s.counterpartyOffDay)
                              : "—"}
                            )
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                        {s.message ? (
                          <span className="mt-1 block text-xs text-slate-500">
                            {s.message}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 sm:px-4 align-middle">
                        <div className="flex flex-col gap-1.5">
                          {s.status === "pending_admin" ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleApproveDayOffSwap(s.id)}
                                className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100 touch-manipulation whitespace-nowrap"
                              >
                                <CheckCircle className="h-3.5 w-3.5 shrink-0" />
                                Valider
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleRejectDayOffSwapAdmin(s.id)
                                }
                                className="inline-flex items-center justify-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 touch-manipulation whitespace-nowrap"
                              >
                                <XCircle className="h-3.5 w-3.5 shrink-0" />
                                Refuser
                              </button>
                            </>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                          {!inboxOnly ? (
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteDayOffSwapPermanently(s.id)
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100 touch-manipulation whitespace-nowrap"
                            >
                              <Trash2 className="h-3.5 w-3.5 shrink-0" />
                              Supprimer
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "audit" && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Journal technique des soumissions (congés, maladie, urgences motivées)
            avec date, personne, action, adresse IP et navigateur. Renseignement
            additionnel en attendant une confirmation d&apos;identité plus forte.
          </p>
          {traceabilityLogs.length === 0 ? (
            <div className="card text-center py-16">
              <ScrollText className="mx-auto h-14 w-14 text-slate-300" />
              <p className="mt-4 text-slate-600">Aucune entrée pour le moment</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-3 sm:px-4">Date / heure</th>
                    <th className="px-3 py-3 sm:px-4">Personne</th>
                    <th className="px-3 py-3 sm:px-4">Action</th>
                    <th className="hidden md:table-cell px-3 py-3 sm:px-4">
                      IP
                    </th>
                    <th className="hidden lg:table-cell px-3 py-3 sm:px-4 max-w-[200px]">
                      Navigateur
                    </th>
                    <th className="px-3 py-3 sm:px-4 w-24">Détail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {traceabilityLogs.map((row) => (
                    <Fragment key={row.id}>
                      <tr className="align-top hover:bg-slate-50/80">
                        <td className="px-3 py-3 sm:px-4 text-slate-600 whitespace-nowrap">
                          {safeFormatDateTime(row.createdAt)}
                        </td>
                        <td className="px-3 py-3 sm:px-4">
                          <span className="font-medium text-slate-800">
                            {row.educatorName}
                          </span>
                          <span className="mt-0.5 block text-xs text-slate-500 md:hidden">
                            {row.ip || "—"}
                          </span>
                        </td>
                        <td className="px-3 py-3 sm:px-4">
                          <span className="text-slate-800">
                            {auditActionLabel(row.action)}
                          </span>
                          {row.resourceId && (
                            <span className="mt-0.5 block font-mono text-xs text-slate-500 truncate max-w-[140px] sm:max-w-none">
                              {row.resourceType} · {row.resourceId.slice(0, 12)}…
                            </span>
                          )}
                        </td>
                        <td className="hidden md:table-cell px-3 py-3 sm:px-4 font-mono text-xs text-slate-600">
                          {row.ip || "—"}
                        </td>
                        <td className="hidden lg:table-cell px-3 py-3 sm:px-4 text-xs text-slate-600 max-w-[220px] break-all">
                          {shortenUserAgent(row.userAgent, 80)}
                        </td>
                        <td className="px-3 py-3 sm:px-4">
                          {row.detail ? (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedAuditId((id) =>
                                  id === row.id ? null : row.id
                                )
                              }
                              className="text-primary-600 hover:underline text-xs font-medium touch-manipulation"
                            >
                              {expandedAuditId === row.id
                                ? "Masquer"
                                : "Voir"}
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                      {expandedAuditId === row.id && row.detail && (
                        <tr className="bg-slate-50">
                          <td
                            colSpan={6}
                            className="px-3 py-3 sm:px-4 border-t border-slate-100"
                          >
                            <pre className="text-xs text-slate-700 whitespace-pre-wrap break-words font-sans max-h-48 overflow-y-auto">
                              {(() => {
                                try {
                                  return JSON.stringify(
                                    JSON.parse(row.detail!),
                                    null,
                                    2
                                  );
                                } catch {
                                  return row.detail;
                                }
                              })()}
                            </pre>
                            {row.userAgent && (
                              <p className="mt-2 text-xs text-slate-500 lg:hidden break-all">
                                UA : {row.userAgent}
                              </p>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "accountingAudit" && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Registre complet : journal, dépenses fixes, petite caisse,
            paramètres comptables, fiches paie (admin), import horaire PDF, et
            suppression d&apos;une journée. La colonne{" "}
            <strong>Journée</strong> est la date comptable touchée (ex. 16 oct.) ;
            <strong> Date / heure</strong> est le moment où Kamar ou l&apos;admin a
            enregistré.
          </p>
          {accountingAuditLogs.length > 0 ? (
            <label className="flex flex-col sm:flex-row sm:items-center gap-2 text-sm">
              <span className="text-slate-600 shrink-0">Filtrer (jour AAAA-MM-JJ ou nom) :</span>
              <input
                type="search"
                className="input-field max-w-xs"
                placeholder="ex. 2025-10-16 ou Kamar"
                value={comptaTraceJournalFilter}
                onChange={(e) => setComptaTraceJournalFilter(e.target.value)}
              />
            </label>
          ) : null}
          {accountingAuditLogs.length === 0 ? (
            <div className="card text-center py-16">
              <Wallet className="mx-auto h-14 w-14 text-slate-300" />
              <p className="mt-4 text-slate-600">
                Aucune modification comptable enregistrée pour le moment
              </p>
            </div>
          ) : accountingAuditLogsFiltered.length === 0 ? (
            <div className="card text-center py-10">
              <p className="text-slate-600">Aucun résultat pour ce filtre.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-3 sm:px-4">Date / heure</th>
                    <th className="px-3 py-3 sm:px-4">Modifié par</th>
                    <th className="px-3 py-3 sm:px-4">Journée</th>
                    <th className="px-3 py-3 sm:px-4">Type</th>
                    <th className="px-3 py-3 sm:px-4">Ligne</th>
                    <th className="px-3 py-3 sm:px-4 min-w-[200px]">
                      Avant → Après
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {accountingAuditLogsFiltered.map((row) => {
                    const parsed = parseAccountingAuditDetail(row.detail);
                    return (
                      <tr key={row.id} className="align-top hover:bg-slate-50/80">
                        <td className="px-3 py-3 sm:px-4 text-slate-600 whitespace-nowrap">
                          {safeFormatDateTime(row.createdAt)}
                        </td>
                        <td className="px-3 py-3 sm:px-4 font-medium text-slate-800">
                          {row.educatorName}
                        </td>
                        <td className="px-3 py-3 sm:px-4 whitespace-nowrap text-slate-700">
                          {parsed?.journalDate
                            ? safeFormatDate(parsed.journalDate)
                            : "—"}
                        </td>
                        <td className="px-3 py-3 sm:px-4">
                          {parsed ? (
                            <span className="flex flex-col gap-0.5">
                              <span
                                className={`inline-flex w-fit rounded-full px-2 py-0.5 text-xs font-medium ${
                                  parsed.changeType === "modified"
                                    ? "bg-amber-100 text-amber-900"
                                    : parsed.changeType === "added"
                                      ? "bg-emerald-100 text-emerald-900"
                                      : "bg-rose-100 text-rose-900"
                                }`}
                              >
                                {accountingChangeTypeLabel(parsed.changeType)}
                              </span>
                              {parsed.scope ? (
                                <span className="text-[10px] text-slate-500">
                                  {parsed.scope.replace(/_/g, " ")}
                                </span>
                              ) : null}
                            </span>
                          ) : (
                            auditActionLabel(row.action)
                          )}
                        </td>
                        <td className="px-3 py-3 sm:px-4 text-slate-700 max-w-[220px]">
                          {parsed?.lineSummary ?? "—"}
                        </td>
                        <td className="px-3 py-3 sm:px-4 text-slate-700">
                          {parsed?.changes && parsed.changes.length > 0 ? (
                            <ul className="space-y-1.5">
                              {parsed.changes.map((c) => (
                                <li key={c.field} className="text-xs sm:text-sm">
                                  <span className="font-medium text-slate-800">
                                    {c.fieldLabel} :
                                  </span>{" "}
                                  <span className="text-rose-700 line-through decoration-rose-300/80">
                                    {c.beforeDisplay}
                                  </span>
                                  <span className="text-slate-400 mx-1">→</span>
                                  <span className="text-emerald-800 font-medium">
                                    {c.afterDisplay}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          ) : parsed?.snapshot ? (
                            <span className="text-xs text-slate-600">
                              {(parsed.snapshot.clockIn ||
                                parsed.snapshot.clockOut) && (
                                <>
                                  Pointage :{" "}
                                  {parsed.snapshot.clockIn ?? "—"} →{" "}
                                  {parsed.snapshot.clockOut ?? "—"}
                                  {" · "}
                                </>
                              )}
                              {parsed.snapshot.hoursWorked != null && (
                                <>
                                  Heures payables : {parsed.snapshot.hoursWorked} h
                                  {" · "}
                                </>
                              )}
                              {parsed.snapshot.amountCents != null && (
                                <>
                                  Montant :{" "}
                                  {(parsed.snapshot.amountCents / 100).toFixed(2)}{" "}
                                  $
                                </>
                              )}
                            </span>
                          ) : (
                            <span className="text-slate-400 text-xs">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "logins" && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Historique des connexions réussies (page d&apos;accueil), pour tout
            le personnel — y compris sans demande de congés ni déclaration de
            maladie. Adresse IP et navigateur par usage interne.
          </p>
          {loginLogs.length === 0 ? (
            <div className="card text-center py-16">
              <LogIn className="mx-auto h-14 w-14 text-slate-300" />
              <p className="mt-4 text-slate-600">Aucune connexion enregistrée</p>
              <p className="mt-2 text-xs text-slate-500">
                Les prochaines connexions apparaîtront ici après déploiement.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium uppercase tracking-wide text-slate-500">
                    <th className="px-3 py-3 sm:px-4">Date / heure</th>
                    <th className="px-3 py-3 sm:px-4">Personne</th>
                    <th className="px-3 py-3 sm:px-4">Fonction</th>
                    <th className="hidden sm:table-cell px-3 py-3 sm:px-4 max-w-[180px]">
                      Courriel
                    </th>
                    <th className="hidden md:table-cell px-3 py-3 sm:px-4">
                      IP
                    </th>
                    <th className="hidden lg:table-cell px-3 py-3 sm:px-4 max-w-[200px]">
                      Navigateur
                    </th>
                    <th className="px-3 py-3 sm:px-4 w-24">Plus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loginLogs.map((row) => {
                    const { role, email } = parseLoginDetail(row.detail);
                    return (
                      <Fragment key={row.id}>
                        <tr className="align-top hover:bg-slate-50/80">
                          <td className="px-3 py-3 sm:px-4 text-slate-600 whitespace-nowrap">
                            {safeFormatDateTime(row.createdAt)}
                          </td>
                          <td className="px-3 py-3 sm:px-4">
                            <span className="font-medium text-slate-800">
                              {row.educatorName}
                            </span>
                            <span className="mt-0.5 block text-xs text-slate-500 md:hidden">
                              {row.ip || "—"}
                            </span>
                          </td>
                          <td className="px-3 py-3 sm:px-4 text-slate-700">
                            {role ? roleLabelFr(role) : "—"}
                          </td>
                          <td className="hidden sm:table-cell px-3 py-3 sm:px-4 text-xs text-slate-600 break-all max-w-[200px]">
                            {email || "—"}
                          </td>
                          <td className="hidden md:table-cell px-3 py-3 sm:px-4 font-mono text-xs text-slate-600">
                            {row.ip || "—"}
                          </td>
                          <td className="hidden lg:table-cell px-3 py-3 sm:px-4 text-xs text-slate-600 max-w-[220px] break-all">
                            {shortenUserAgent(row.userAgent, 80)}
                          </td>
                          <td className="px-3 py-3 sm:px-4">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedLoginId((id) =>
                                  id === row.id ? null : row.id
                                )
                              }
                              className="text-primary-600 hover:underline text-xs font-medium touch-manipulation"
                            >
                              {expandedLoginId === row.id ? "Masquer" : "Détail"}
                            </button>
                          </td>
                        </tr>
                        {expandedLoginId === row.id && (
                          <tr className="bg-slate-50">
                            <td
                              colSpan={7}
                              className="px-3 py-3 sm:px-4 border-t border-slate-100 text-xs text-slate-700 space-y-2"
                            >
                              {email && (
                                <p>
                                  <span className="font-medium text-slate-500">
                                    Courriel :{" "}
                                  </span>
                                  {email}
                                </p>
                              )}
                              {row.userAgent && (
                                <p className="break-all">
                                  <span className="font-medium text-slate-500">
                                    Navigateur complet :{" "}
                                  </span>
                                  {row.userAgent}
                                </p>
                              )}
                              <p className="font-mono text-slate-600">
                                ID profil : {row.educatorId}
                              </p>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === "educators" && (
        <div className="card max-w-2xl space-y-6">
          <h2 className="font-display text-lg font-semibold text-slate-800">
            Personnel — Éducatrices, cuisinière, entretien, secrétaire
          </h2>
          <p className="text-sm text-slate-500">
            Rang d&apos;ancienneté (1 = plus ancienne, 15 = plus récente). Le
            statut qualifié sert au ratio et à la priorité.
          </p>
          {!inboxOnly && (
            <div className="rounded-xl border border-primary-200 bg-primary-50/40 p-4 space-y-3">
              <h3 className="font-medium text-slate-800 flex items-center gap-2">
                <Plus className="h-4 w-4 text-primary-600" />
                Ajouter une éducatrice
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Nom
                  </label>
                  <input
                    type="text"
                    value={addEducatorForm.name}
                    onChange={(e) =>
                      setAddEducatorForm((f) => ({ ...f, name: e.target.value }))
                    }
                    placeholder="Samiha"
                    className="input-field text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Identifiant profil
                  </label>
                  <input
                    type="text"
                    value={addEducatorForm.id}
                    onChange={(e) =>
                      setAddEducatorForm((f) => ({
                        ...f,
                        id: e.target.value.toLowerCase(),
                      }))
                    }
                    placeholder="samiha"
                    className="input-field text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Courriel
                  </label>
                  <input
                    type="email"
                    value={addEducatorForm.email}
                    onChange={(e) =>
                      setAddEducatorForm((f) => ({ ...f, email: e.target.value }))
                    }
                    placeholder="samiha@garderie.fr"
                    className="input-field text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Rang ancienneté (1–15)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={15}
                    value={addEducatorForm.seniorityRank}
                    onChange={(e) =>
                      setAddEducatorForm((f) => ({
                        ...f,
                        seniorityRank: e.target.value,
                      }))
                    }
                    placeholder="13"
                    className="input-field text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-600">
                    Mot de passe initial
                  </label>
                  <input
                    type="password"
                    value={addEducatorForm.password}
                    onChange={(e) =>
                      setAddEducatorForm((f) => ({
                        ...f,
                        password: e.target.value,
                      }))
                    }
                    placeholder="Min. 4 caractères"
                    className="input-field text-sm"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={addEducatorForm.isQualified}
                  onChange={(e) =>
                    setAddEducatorForm((f) => ({
                      ...f,
                      isQualified: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-slate-300"
                />
                Éducatrice qualifiée
              </label>
              {addEducatorError && (
                <p className="text-sm text-rose-600">{addEducatorError}</p>
              )}
              <button
                type="button"
                onClick={handleAddEducator}
                disabled={addingEducator}
                className="btn-primary text-sm"
              >
                {addingEducator ? "Création…" : "Créer le compte"}
              </button>
            </div>
          )}
          <div className="space-y-4">
            {educatorsList
              .filter((e) => e.role !== "admin")
              .sort((a, b) => (a.seniorityRank ?? 99) - (b.seniorityRank ?? 99))
              .map((edu) => (
                <div
                  key={edu.id}
                  className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex-1">
                    <p className="font-medium text-slate-800">{edu.name}</p>
                    {(edu.role === "educatrice" || edu.role === "cuisiniere" || edu.role === "entretien" || edu.role === "secretaire") && (
                      <button
                        onClick={() => {
                          const adminBackup = sessionStorage.getItem("user");
                          if (adminBackup) {
                            sessionStorage.setItem("adminUserBackup", adminBackup);
                          }
                          sessionStorage.setItem(
                            "user",
                            JSON.stringify({ ...edu, _adminAccess: true })
                          );
                          router.push("/dashboard");
                        }}
                        className="mt-2 text-sm text-primary-600 hover:underline"
                      >
                        Accéder au compte (ex. départ)
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-4 sm:flex-1">
                    {edu.role === "educatrice" && (
                      <>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Rang ancienneté (1–15)
                      </label>
                      <select
                        value={edu.seniorityRank ?? ""}
                        onChange={async (e) => {
                          const val = e.target.value;
                          const rank = val ? parseInt(val, 10) : undefined;
                          const actor = getStaffActorId();
                          if (!actor) return;
                          const res = await fetch("/api/educators", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              id: edu.id,
                              seniorityRank: rank,
                              _actorEducatorId: actor,
                            }),
                          });
                          if (res.ok) {
                            const updated = await res.json();
                            setEducatorsList((prev) =>
                              prev.map((x) => (x.id === edu.id ? updated : x))
                            );
                          }
                        }}
                        className="input-field text-sm"
                      >
                        <option value="">—</option>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map(
                          (n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-600">
                        Indemnité vacances (% brut)
                      </label>
                      <select
                        value={edu.vacationIndemnityPercent === 6 ? 6 : 4}
                        onChange={async (e) => {
                          const v = parseInt(e.target.value, 10) === 6 ? 6 : 4;
                          const actor = getStaffActorId();
                          if (!actor) return;
                          const res = await fetch("/api/educators", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              id: edu.id,
                              vacationIndemnityPercent: v,
                              _actorEducatorId: actor,
                            }),
                          });
                          if (res.ok) {
                            const updated = await res.json();
                            setEducatorsList((prev) =>
                              prev.map((x) => (x.id === edu.id ? updated : x))
                            );
                          }
                        }}
                        className="input-field text-sm"
                      >
                        <option value={4}>4 %</option>
                        <option value={6}>6 %</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id={`qual-${edu.id}`}
                        checked={edu.isQualified ?? false}
                        onChange={async (e) => {
                          const val = e.target.checked;
                          const actor = getStaffActorId();
                          if (!actor) return;
                          const res = await fetch("/api/educators", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              id: edu.id,
                              isQualified: val,
                              _actorEducatorId: actor,
                            }),
                          });
                          if (res.ok) {
                            const updated = await res.json();
                            setEducatorsList((prev) =>
                              prev.map((x) => (x.id === edu.id ? updated : x))
                            );
                          }
                        }}
                        className="h-4 w-4 rounded border-slate-300"
                      />
                      <label
                        htmlFor={`qual-${edu.id}`}
                        className="text-sm font-medium text-slate-700"
                      >
                        Qualifiée
                      </label>
                    </div>
                      </>
                    )}
                    <div className="w-full sm:w-auto">
                      {passwordEditFor === edu.id ? (
                        <div className="flex flex-wrap gap-2">
                          <input
                            type="password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Nouveau mot de passe"
                            className="input-field text-sm w-36"
                            autoFocus
                          />
                          <button
                            onClick={async () => {
                              if (!newPassword.trim()) return;
                              const actor = getStaffActorId();
                              if (!actor) return;
                              const res = await fetch("/api/educators", {
                                method: "PATCH",
                                headers: {
                                  "Content-Type": "application/json",
                                },
                                body: JSON.stringify({
                                  id: edu.id,
                                  newPassword: newPassword.trim(),
                                  _actorEducatorId: actor,
                                }),
                              });
                              if (res.ok) {
                                setPasswordEditFor(null);
                                setNewPassword("");
                              }
                            }}
                            className="btn-primary text-sm py-2"
                          >
                            OK
                          </button>
                          <button
                            onClick={() => {
                              setPasswordEditFor(null);
                              setNewPassword("");
                            }}
                            className="btn-secondary text-sm py-2"
                          >
                            Annuler
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setPasswordEditFor(edu.id);
                            setNewPassword("");
                          }}
                          className="text-sm text-primary-600 hover:underline"
                        >
                          Changer mot de passe
                        </button>
                      )}
                    </div>
                    {!inboxOnly &&
                      (edu.role === "educatrice" ||
                        edu.role === "cuisiniere" ||
                        edu.role === "entretien") &&
                      edu.id !== "demo-visite" && (
                        <button
                          type="button"
                          onClick={() =>
                            handleArchiveDepartedEducator(edu.id, edu.name)
                          }
                          className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-rose-700 hover:text-rose-800 hover:underline touch-manipulation"
                        >
                          <Ban className="h-4 w-4 shrink-0" />
                          Archiver (a quitté l&apos;entreprise)
                        </button>
                      )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {activeTab === "rules" && rules && (
        <div className="card max-w-2xl space-y-6">
          <h2 className="font-display text-lg font-semibold text-slate-800">
            Conditions d&apos;acceptation des congés
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Max. personnes en congés simultanément
              </label>
              <input
                type="number"
                min={1}
                value={rules.maxConcurrentVacations}
                onChange={(e) =>
                  setRules({
                    ...rules,
                    maxConcurrentVacations: Math.max(
                      1,
                      parseInt(e.target.value) || 1
                    ),
                  })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Préavis minimum (jours)
              </label>
              <input
                type="number"
                min={0}
                value={rules.minAdvanceNoticeDays}
                onChange={(e) =>
                  setRules({
                    ...rules,
                    minAdvanceNoticeDays: Math.max(
                      0,
                      parseInt(e.target.value) || 0
                    ),
                  })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Jours consécutifs maximum
              </label>
              <input
                type="number"
                min={1}
                value={rules.maxConsecutiveDays}
                onChange={(e) =>
                  setRules({
                    ...rules,
                    maxConsecutiveDays: Math.max(
                      1,
                      parseInt(e.target.value) || 1
                    ),
                  })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Demandes max. par mois (même mois de dépôt et de congés)
              </label>
              <p className="mb-2 text-xs text-slate-500">
                Compte seulement les demandes déposées dans un mois pour des vacances
                qui tombent dans ce même mois. Une autre demande le même mois pour un
                autre mois de congés reste permise.
              </p>
              <input
                type="number"
                min={1}
                value={rules.maxRequestsPerMonth}
                onChange={(e) =>
                  setRules({
                    ...rules,
                    maxRequestsPerMonth: Math.max(
                      1,
                      parseInt(e.target.value) || 1
                    ),
                  })
                }
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Demandes acceptées max. par année (1 avr → 31 mars, par personne)
              </label>
              <p className="mb-2 text-xs text-slate-500">
                Compte seulement les demandes acceptées dont les dates tombent dans
                l&apos;année de congés de la période demandée. Une demande pour après le
                31 mars n&apos;est pas bloquée par le plafond de l&apos;année en cours.
                Refusées et annulées ne comptent pas.
              </p>
              <input
                type="number"
                min={1}
                value={rules.maxRequestsPerYear ?? 2}
                onChange={(e) =>
                  setRules({
                    ...rules,
                    maxRequestsPerYear: Math.max(
                      1,
                      parseInt(e.target.value) || 1
                    ),
                  })
                }
                className="input-field"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <h3 className="mb-2 font-medium text-slate-800">
              Plafond des congés déjà acceptés (1 avril → 31 mars)
            </h3>
            <p className="mb-4 text-sm text-slate-500">
              Au-delà de ces seuils, la demande est{' '}
              <strong className="text-slate-700">refusée automatiquement</strong> comme les
              autres refus : la personne peut soumettre une{' '}
              <strong className="text-slate-700">urgence motivée</strong> pour examen par
              l&apos;administration. L&apos;année de référence va du{' '}
              <strong className="text-slate-700">1 avril au 31 mars</strong> suivant.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Jours de congés acceptés max. par an (cumul)
                </label>
                <input
                  type="number"
                  min={1}
                  value={rules.maxAcceptedVacationDaysPerYear ?? 21}
                  onChange={(e) =>
                    setRules({
                      ...rules,
                      maxAcceptedVacationDaysPerYear: Math.max(
                        1,
                        parseInt(e.target.value) || 1
                      ),
                    })
                  }
                  className="input-field"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Périodes qui se chevauchent ou se suivent sont comptées sans doublon
                  de jour.
                </p>
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Demandes acceptées max. par an (sur l&apos;année de début)
                </label>
                <input
                  type="number"
                  min={1}
                  value={rules.maxAcceptedRequestsPerYear ?? 3}
                  onChange={(e) =>
                    setRules({
                      ...rules,
                      maxAcceptedRequestsPerYear: Math.max(
                        1,
                        parseInt(e.target.value) || 1
                      ),
                    })
                  }
                  className="input-field"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Chaque demande acceptée compte pour l&apos;année de congés (1 avril → 31
                  mars) de sa date de début. Les demandes refusées ou annulées ne comptent
                  pas. Si « demandes acceptées max. par année » (ci-dessus) est plus bas,
                  cette limite-là s&apos;applique d&apos;abord.
                </p>
              </div>
            </div>
          </div>

          {/* Ratio qualifiées / non qualifiées */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <h3 className="mb-4 font-medium text-slate-800">
              Ratio éducatrices présentes
            </h3>
            <p className="mb-4 text-sm text-slate-500">
              Minimum à maintenir pour accepter une demande de congés.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Qualifiées min. présentes
                </label>
                <input
                  type="number"
                  min={0}
                  value={rules.minQualifiedPresent ?? 1}
                  onChange={(e) =>
                    setRules({
                      ...rules,
                      minQualifiedPresent: Math.max(
                        0,
                        parseInt(e.target.value) || 0
                      ),
                    })
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Non qualifiées min. présentes
                </label>
                <input
                  type="number"
                  min={0}
                  value={rules.minNonQualifiedPresent ?? 0}
                  onChange={(e) =>
                    setRules({
                      ...rules,
                      minNonQualifiedPresent: Math.max(
                        0,
                        parseInt(e.target.value) || 0
                      ),
                    })
                  }
                  className="input-field"
                />
              </div>
            </div>
          </div>

          <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600">
            <strong>Première arrivée, première servie</strong> : lorsqu&apos;il n&apos;y a plus de place,
            la nouvelle demande est refusée. Un congé déjà accepté n&apos;est jamais annulé.
          </p>

          {/* 52 semaines de l'année — règles appliquées à chaque jour */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <h3 className="mb-2 font-medium text-slate-800">
              52 semaines — Règles par semaine (prises en compte par jour)
            </h3>
            <p className="mb-4 text-sm text-slate-500">
              Chaque règle s&apos;applique à tous les jours de la semaine. Laisser vide pour
              utiliser les règles globales.
            </p>
            <div className="max-h-[400px] space-y-2 overflow-y-auto pr-2">
              {getAllBiWeekRanges(new Date().getFullYear()).map(({ index, label }) => {
                const override = (rules.biWeekRules || [])[index - 1];
                const updateOverride = (
                  field: "maxConcurrentVacations" | "minQualifiedPresent" | "minNonQualifiedPresent",
                  value: number | undefined
                ) => {
                  const arr = [...(rules.biWeekRules || Array(52).fill(null))];
                  const current = arr[index - 1] || {};
                  const next = { ...current, [field]: value };
                  const hasAny =
                    next.maxConcurrentVacations != null ||
                    next.minQualifiedPresent != null ||
                    next.minNonQualifiedPresent != null;
                  arr[index - 1] = hasAny ? next : null;
                  setRules({ ...rules, biWeekRules: arr });
                };
                return (
                  <div
                    key={index}
                    className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-2 sm:flex-row sm:items-center"
                  >
                    <span className="min-w-[220px] text-sm font-medium text-slate-700">
                      {label}
                    </span>
                    <div className="flex flex-1 flex-wrap gap-2">
                      <input
                        type="number"
                        min={0}
                        placeholder="Max congés"
                        value={override?.maxConcurrentVacations ?? ""}
                        onChange={(e) =>
                          updateOverride(
                            "maxConcurrentVacations",
                            e.target.value ? parseInt(e.target.value) : undefined
                          )
                        }
                        className="input-field w-24 text-sm"
                        title="Max personnes en congés"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="Qual. min"
                        value={override?.minQualifiedPresent ?? ""}
                        onChange={(e) =>
                          updateOverride(
                            "minQualifiedPresent",
                            e.target.value ? parseInt(e.target.value) : undefined
                          )
                        }
                        className="input-field w-24 text-sm"
                        title="Qualifiées min. présentes"
                      />
                      <input
                        type="number"
                        min={0}
                        placeholder="Non qual. min"
                        value={override?.minNonQualifiedPresent ?? ""}
                        onChange={(e) =>
                          updateOverride(
                            "minNonQualifiedPresent",
                            e.target.value ? parseInt(e.target.value) : undefined
                          )
                        }
                        className="input-field w-24 text-sm"
                        title="Non qualifiées min. présentes"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Dates interdites
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="date"
                value={newBlackoutDate}
                onChange={(e) => setNewBlackoutDate(e.target.value)}
                className="input-field flex-1"
              />
              <button
                onClick={addBlackoutDate}
                className="btn-secondary flex items-center gap-1"
              >
                <Plus className="h-4 w-4" /> Ajouter
              </button>
            </div>
            {rules.blackoutDates.length > 0 ? (
              <div className="flex flex-wrap gap-2 mt-2">
                {rules.blackoutDates.map((d) => (
                  <span
                    key={d}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700"
                  >
                    {safeFormatDate(d)}
                    <button
                      onClick={() => removeBlackoutDate(d)}
                      className="ml-1 rounded p-0.5 hover:bg-slate-200 text-slate-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 mt-2">Aucune date interdite</p>
            )}
          </div>

          {saveStatus === "success" && (
            <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">
              ✓ Règles enregistrées avec succès
            </p>
          )}
          {saveStatus === "error" && (
            <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">
              ✗ Erreur : {saveError}
            </p>
          )}
          <button
            onClick={handleSaveRules}
            disabled={saving}
            className="btn-primary flex items-center gap-2"
          >
            <Save className="h-4 w-4" />
            {saving ? "Enregistrement..." : "Enregistrer les règles"}
          </button>
        </div>
      )}
    </div>

    {appealReviewModal && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="appeal-review-title"
      >
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
          <h3
            id="appeal-review-title"
            className="font-display text-lg font-semibold text-slate-800"
          >
            {appealReviewModal.decision === "accepted"
              ? "Accepter l’urgence motivée"
              : "Refuser l’urgence motivée"}
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            {appealReviewModal.educatorName} — ce message sera visible sur son
            tableau de bord avec votre décision.
          </p>
          <label
            htmlFor="admin-appeal-msg"
            className="mt-4 block text-sm font-medium text-slate-700"
          >
            Message pour l&apos;employé·e (obligatoire)
          </label>
          <textarea
            id="admin-appeal-msg"
            value={appealReviewMessage}
            onChange={(e) => setAppealReviewMessage(e.target.value)}
            className="input-field mt-1 min-h-[100px] resize-y"
            rows={4}
            placeholder={
              appealReviewModal.decision === "accepted"
                ? "Ex. : Votre situation est acceptée, le congé est approuvé…"
                : "Ex. : Malgré votre urgence, nous ne pouvons pas accorder ces dates…"
            }
          />
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              onClick={() => {
                setAppealReviewModal(null);
                setAppealReviewMessage("");
              }}
            >
              Fermer
            </button>
            <button
              type="button"
              className={`rounded-lg px-4 py-2 text-sm font-medium text-white ${
                appealReviewModal.decision === "accepted"
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-rose-600 hover:bg-rose-700"
              }`}
              onClick={() => void submitAppealReview()}
            >
              {appealReviewModal.decision === "accepted"
                ? "Confirmer l’acceptation"
                : "Confirmer le refus"}
            </button>
          </div>
        </div>
      </div>
    )}

    {cancelVacationModal && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cancel-vacation-title"
      >
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
          <h3
            id="cancel-vacation-title"
            className="font-display text-lg font-semibold text-slate-800"
          >
            Annuler le congé accepté
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            {cancelVacationModal.educatorName} — ce message sera visible sur son
            tableau de bord.
          </p>
          <label
            htmlFor="admin-cancel-msg"
            className="mt-4 block text-sm font-medium text-slate-700"
          >
            Message pour l&apos;employé·e (obligatoire)
          </label>
          <textarea
            id="admin-cancel-msg"
            value={cancelVacationMessage}
            onChange={(e) => setCancelVacationMessage(e.target.value)}
            className="input-field mt-1 min-h-[100px] resize-y"
            rows={4}
            placeholder="Ex. : Planning révisé, besoin d’effectif sur ces dates…"
          />
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              onClick={() => {
                setCancelVacationModal(null);
                setCancelVacationMessage("");
              }}
            >
              Fermer
            </button>
            <button
              type="button"
              className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900"
              onClick={() => void submitAdminCancelVacation()}
            >
              Confirmer l&apos;annulation
            </button>
          </div>
        </div>
      </div>
    )}
    </>
  );
}
