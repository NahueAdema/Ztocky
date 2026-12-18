"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { friendlyError } from "@/lib/friendly-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  UserPlus,
  Shield,
  Trash2,
  Mail,
  Crown,
  UserCog,
  Loader2,
  Users,
  Clock,
  Send,
  XCircle,
  RefreshCw,
} from "lucide-react";

type Member = {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: "OWNER" | "ADMIN" | "MEMBER";
  joinedAt: string;
};

type Invitation = {
  id: string;
  email: string;
  role: "ADMIN" | "MEMBER";
  invitedBy: string;
  expiresAt: string;
  createdAt: string;
};

interface TeamManagerProps {
  currentUserId: string;
  canManage: boolean;
  workspaceName: string;
}

// Los valores internos OWNER/ADMIN/MEMBER no cambian; solo se muestran en palabras.
const roleConfig = {
  OWNER: { label: "Dueño", icon: Crown, tone: "default" as const },
  ADMIN: { label: "Encargada o encargado", icon: UserCog, tone: "accent" as const },
  MEMBER: { label: "Empleada o empleado", icon: UserPlus, tone: "muted" as const },
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function initials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function TeamManager({ currentUserId, canManage, workspaceName }: TeamManagerProps) {
  const { toast } = useToast();
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"ADMIN" | "MEMBER">("MEMBER");
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);

  const [removing, setRemoving] = useState<Member | null>(null);
  const [removingInvite, setRemovingInvite] = useState<string | null>(null);
  const [busyRole, setBusyRole] = useState<string | null>(null);
  const [roleChange, setRoleChange] = useState<{ member: Member; role: "ADMIN" | "MEMBER" } | null>(null);
  const [resending, setResending] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard/workspace/members");
      if (res.ok) {
        const data = await res.json();
        setMembers(data.members || []);
        setInvitations(data.invitations || []);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleInvite = async () => {
    const email = inviteEmail.trim();
    if (!EMAIL_PATTERN.test(email)) {
      setInviteError("Escribí un email completo, por ejemplo ana@negocio.com.");
      return;
    }
    setInviteError(null);
    setInviting(true);
    try {
      const res = await fetch("/api/dashboard/workspace/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role: inviteRole }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(friendlyError(data.error, "No se pudo enviar la invitación."), "error");
        return;
      }
      toast(`Invitación enviada a ${email}`, "success");
      setInviteEmail("");
      setInviteRole("MEMBER");
      fetchAll();
    } catch {
      toast(friendlyError("error de conexión"), "error");
    } finally {
      setInviting(false);
    }
  };

  const performRoleChange = async (member: Member, role: "ADMIN" | "MEMBER") => {
    setBusyRole(member.id);
    try {
      const res = await fetch(`/api/dashboard/workspace/members/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(friendlyError(data.error, "No se pudo cambiar el rol."), "error");
        return;
      }
      toast(`Listo, ${member.name} ahora es ${roleConfig[role].label.toLowerCase()}.`, "success");
      fetchAll();
    } catch {
      toast(friendlyError("error de conexión"), "error");
    } finally {
      setBusyRole(null);
    }
  };

  const handleRoleChange = (member: Member, role: "ADMIN" | "MEMBER") => {
    if (member.role === role) return;
    setRoleChange({ member, role });
  };

  const handleRemove = async () => {
    if (!removing) return;
    try {
      const res = await fetch(`/api/dashboard/workspace/members/${removing.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(friendlyError(data.error, "No se pudo quitar a esa persona."), "error");
        setRemoving(null);
        return;
      }
      toast("Listo, la saqué del equipo.", "success");
      setRemoving(null);
      fetchAll();
    } catch {
      toast(friendlyError("error de conexión"), "error");
      setRemoving(null);
    }
  };

  const handleRemoveInvite = async () => {
    if (!removingInvite) return;
    try {
      const res = await fetch(`/api/dashboard/workspace/invite/${removingInvite}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast(friendlyError(data.error, "No se pudo cancelar la invitación."), "error");
        setRemovingInvite(null);
        return;
      }
      toast("Listo, cancelé la invitación.", "success");
      setRemovingInvite(null);
      fetchAll();
    } catch {
      toast(friendlyError("error de conexión"), "error");
      setRemovingInvite(null);
    }
  };

  const handleResend = async (invitationId: string) => {
    setResending(invitationId);
    try {
      const res = await fetch("/api/dashboard/workspace/invite/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invitationId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(friendlyError(data.error, "No se pudo reenviar la invitación."), "error");
        return;
      }
      toast("Listo, reenvié la invitación.", "success");
    } catch {
      toast(friendlyError("error de conexión"), "error");
    } finally {
      setResending(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Invite card */}
      {canManage && (
        <div className="rounded-2xl border border-primary/10 bg-gradient-to-r from-primary/5 to-teal-500/5 p-5">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
              <UserPlus className="h-4 w-4 text-primary" />
            </div>
            <div>
              <p className="text-base font-bold">Invitar a alguien</p>
              <p className="text-sm leading-6 text-muted-foreground">Enviá una invitación por email para sumar a tu equipo.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_200px_auto] sm:items-end">
            <Field label="Email" error={inviteError} hint="Ej: ana@negocio.com">
              {(props) => (
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input
                    {...props}
                    value={inviteEmail}
                    onChange={(event) => { setInviteEmail(event.target.value); setInviteError(null); }}
                    onKeyDown={(event) => event.key === "Enter" && handleInvite()}
                    placeholder="ana@negocio.com"
                    type="email"
                    className="h-11 pl-10"
                  />
                </div>
              )}
            </Field>
            <Field label="Qué va a hacer">
              {(props) => (
                <select
                  {...props}
                  value={inviteRole}
                  onChange={(event) => setInviteRole(event.target.value as "ADMIN" | "MEMBER")}
                  className="h-11 w-full rounded-lg border border-border/60 bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary-light/70"
                >
                  <option value="MEMBER">Empleada o empleado</option>
                  <option value="ADMIN">Encargada o encargado</option>
                </select>
              )}
            </Field>
            <Button className="h-11" onClick={handleInvite} disabled={inviting}>
              {inviting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Enviar invitación
            </Button>
          </div>
        </div>
      )}

      {/* Members */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            <h2 className="text-base font-bold">Tu equipo</h2>
            <Badge tone="muted">{members.length}</Badge>
          </div>
        </div>
        {members.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center px-4">
            <Users className="h-10 w-10 text-muted-foreground/40" />
            <p className="mt-3 text-base font-bold">Todavía no hay nadie en tu equipo</p>
            <p className="mt-1 text-sm text-muted-foreground">Invitá a la persona que trabaja con vos.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {members.map((member) => {
              const cfg = roleConfig[member.role];
              const RoleIcon = cfg.icon;
              const isSelf = member.userId === currentUserId;
              const isOwner = member.role === "OWNER";
              const canEditThis = canManage && !isSelf && !isOwner;
              return (
                <li key={member.id} className="px-5 py-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-teal-600 text-sm font-bold text-white">
                        {initials(member.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-base font-semibold">{member.name}</p>
                          {isSelf && <Badge tone="success">Vos</Badge>}
                          <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                            member.role === "OWNER"
                              ? "border-primary/20 bg-primary/10 text-primary"
                              : member.role === "ADMIN"
                                ? "border-accent/20 bg-accent/10 text-accent"
                                : "border-border/60 bg-muted text-muted-foreground"
                          }`}>
                            <RoleIcon className="h-3 w-3" aria-hidden />
                            {cfg.label}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-sm text-muted-foreground">{member.email}</p>
                        {isOwner && (
                          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" aria-hidden />
                            Desde {new Date(member.joinedAt).toLocaleDateString("es-AR")}
                          </p>
                        )}
                      </div>
                    </div>
                    {canEditThis && (
                      <div className="flex items-center gap-2 pl-[60px] sm:pl-0">
                        <label className="sr-only" htmlFor={`role-${member.id}`}>Cambiar rol de {member.name}</label>
                        <select
                          id={`role-${member.id}`}
                          value={member.role}
                          disabled={busyRole === member.id}
                          onChange={(event) => handleRoleChange(member, event.target.value as "ADMIN" | "MEMBER")}
                          className="h-11 min-w-0 flex-1 rounded-lg border border-border/60 bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary-light/70 disabled:opacity-50 sm:flex-none"
                        >
                          <option value="MEMBER">Empleada o empleado</option>
                          <option value="ADMIN">Encargada o encargado</option>
                        </select>
                        <Button
                          variant="ghost"
                          className="h-11 shrink-0 px-3 text-sm text-danger"
                          onClick={() => setRemoving(member)}
                          disabled={busyRole === member.id}
                          aria-label={`Quitar a ${member.name} del equipo`}
                        >
                          {busyRole === member.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                          Quitar
                        </Button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Invitations */}
      {invitations.length > 0 && (
        <div className="rounded-2xl border border-warning/20 bg-card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-warning/20">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-warning" />
              <h2 className="font-semibold">Invitaciones pendientes</h2>
              <Badge tone="warning">{invitations.length}</Badge>
            </div>
          </div>
          <ul className="divide-y divide-border/60">
            {invitations.map((inv) => (
              <li key={inv.id} className="flex items-center gap-3 px-5 py-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning/10 text-warning">
                  <Mail className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-semibold">{inv.email}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {roleConfig[inv.role].label} · la envió {inv.invitedBy} · vence el{" "}
                    {new Date(inv.expiresAt).toLocaleDateString("es-AR")}
                  </p>
                </div>
                {canManage && (
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="secondary"
                      className="h-8 px-2.5 text-xs"
                      onClick={() => handleResend(inv.id)}
                      disabled={resending === inv.id}
                      title="Reenviar invitación"
                    >
                      {resending === inv.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                      <span className="hidden sm:inline">Reenviar</span>
                    </Button>
                    <button
                      onClick={() => setRemovingInvite(inv.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-danger-light hover:text-danger"
                      title="Cancelar invitación"
                    >
                      <XCircle className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Permissions hint */}
      {canManage && (
        <div className="flex items-start gap-3 rounded-2xl border border-border/60 bg-muted/30 p-4">
          <Shield className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <div className="text-sm leading-6 text-muted-foreground">
            <p className="font-bold text-foreground">Quién puede hacer qué</p>
            <ul className="mt-2 space-y-1.5">
              <li><span className="font-bold text-primary">Dueño</span> — puede todo, incluso anular ventas.</li>
              <li><span className="font-bold text-accent">Encargada o Encargado</span> — carga productos y gastos, no anula ventas.</li>
              <li><span className="font-bold">Empleada o Empleado</span> — vende y anota gastos.</li>
            </ul>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!removing}
        title="¿Quitar a esta persona del equipo?"
        description={`Si sacás a ${removing?.name ?? "esta persona"} de ${workspaceName}, va a perder el acceso. Podés invitarla de nuevo cuando quieras.`}
        confirmLabel="Quitar del equipo"
        onConfirm={handleRemove}
        onCancel={() => setRemoving(null)}
      />
      <ConfirmDialog
        open={!!removingInvite}
        title="Cancelar invitación"
        description="¿Querés cancelar esta invitación? La persona ya no va a poder aceptar el acceso."
        confirmLabel="Cancelar invitación"
        onConfirm={handleRemoveInvite}
        onCancel={() => setRemovingInvite(null)}
      />
      <ConfirmDialog
        open={Boolean(roleChange)}
        title="¿Cambiar el rol de esta persona?"
        description={roleChange
          ? `Cambiar el rol de ${roleChange.member.name} a ${roleConfig[roleChange.role].label}. ${
              roleChange.role === "ADMIN"
                ? "Va a poder cargar productos y gastos, pero no anular ventas."
                : "Solo va a poder vender y anotar gastos."
            }`
          : ""}
        confirmLabel="Sí, cambiar el rol"
        onCancel={() => setRoleChange(null)}
        onConfirm={() => {
          const change = roleChange;
          setRoleChange(null);
          if (change) void performRoleChange(change.member, change.role);
        }}
      />
    </div>
  );
}
