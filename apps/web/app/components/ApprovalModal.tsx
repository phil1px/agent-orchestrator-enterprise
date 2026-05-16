"use client";

import { useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import type { Task, ApprovalDecision } from "../../lib/api";
import { cents } from "../../lib/api";
import { surfaceTokens } from "../../lib/theme";

interface Props {
  task: Task;
  onSubmit: (decision: ApprovalDecision, note: string, edited?: Record<string, unknown>) => Promise<void>;
  onClose: () => void;
}

interface ProposedPayment {
  payee?: string;
  amount_cents?: number;
  due_date?: string;
  memo?: string;
  summary?: string;
}

const SEVERITY_TO_CHIP: Record<string, "error" | "warning" | "default"> = {
  blocking: "error",
  review: "warning",
};

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <Typography
      variant="overline"
      sx={{
        display: "block",
        color: "text.secondary",
        fontSize: "0.7rem",
        letterSpacing: "0.08em",
        mb: 1,
      }}
    >
      {children}
    </Typography>
  );
}

export default function ApprovalModal({ task, onSubmit, onClose }: Props) {
  const [note, setNote] = useState("PE Sarah Chen reviewed and signed off.");
  const [submitting, setSubmitting] = useState<ApprovalDecision | null>(null);

  const compliance = [...task.audit].reverse().find((a) => a.actor === "compliance_agent");
  const intake = [...task.audit].reverse().find((a) => a.actor === "intake_agent");
  const findings = ((compliance?.payload as Record<string, unknown> | undefined)?.findings ?? []) as Array<{
    policy: string;
    severity: string;
    summary: string;
  }>;

  // Pre-drafted payment from enter_review_node, surfaced via task.state
  const proposed = ((task.state as Record<string, unknown> | undefined)?.proposed_payment ?? {}) as ProposedPayment;

  const [amountDollars, setAmountDollars] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");
  const [memo, setMemo] = useState<string>("");

  // Re-seed editable form whenever a different task is shown.
  useEffect(() => {
    setAmountDollars(
      typeof proposed.amount_cents === "number"
        ? (proposed.amount_cents / 100).toFixed(2)
        : "",
    );
    setDueDate(proposed.due_date ?? "");
    setMemo(proposed.memo ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task.id]);

  const submit = async (d: ApprovalDecision) => {
    setSubmitting(d);
    try {
      let edited: Record<string, unknown> | undefined;
      if (d === "approve") {
        const editedFields: Record<string, unknown> = {};
        const parsedAmount = Math.round(parseFloat(amountDollars || "0") * 100);
        if (Number.isFinite(parsedAmount) && parsedAmount !== proposed.amount_cents) {
          editedFields.amount_cents = parsedAmount;
        }
        if (dueDate && dueDate !== proposed.due_date) {
          editedFields.due_date = dueDate;
        }
        if (memo !== (proposed.memo ?? "")) {
          editedFields.memo = memo;
        }
        if (Object.keys(editedFields).length > 0) {
          edited = editedFields;
        }
      }
      await onSubmit(d, note, edited);
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <Dialog
      open
      onClose={() => (submitting ? null : onClose())}
      maxWidth="sm"
      fullWidth
      // Paper overrides: kill MUI's elevation overlay (which tints dark
      // surfaces grey at elevation > 0), pick a crisp near-black surface,
      // and strengthen the border so the dialog reads as a defined card.
      slotProps={{
        paper: {
          elevation: 0,
          sx: (theme) => ({
            borderRadius: 2,
            bgcolor: surfaceTokens(theme.palette.mode).modalBg,
            backgroundImage: "none",
            border: "1px solid",
            borderColor: "divider",
            boxShadow:
              theme.palette.mode === "dark"
                ? "0 25px 50px -12px rgba(0,0,0,0.85)"
                : "0 25px 50px -12px rgba(42,53,71,0.18)",
          }),
        },
      }}
    >
      <DialogTitle sx={{ pr: 6 }}>
        <Box>
          <Typography variant="h6" sx={{ fontSize: "1.05rem", fontWeight: 600 }}>
            Approval required
          </Typography>
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {task.vendor} · {task.project_code} · {cents(task.amount_cents)}
          </Typography>
        </Box>
        <IconButton
          onClick={onClose}
          disabled={submitting !== null}
          aria-label="Close"
          sx={{ position: "absolute", right: 8, top: 12, color: "text.secondary" }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent dividers sx={{ py: 2.5 }}>
        <Stack spacing={3}>
          {/* Compliance findings */}
          <Box>
            <SectionLabel>Compliance findings</SectionLabel>
            <Stack spacing={1}>
              {findings.map((f, i) => (
                <Stack
                  key={i}
                  direction="row"
                  spacing={1.5}
                  alignItems="flex-start"
                  sx={{
                    border: "1px solid",
                    borderColor: "divider",
                    bgcolor: (theme) => surfaceTokens(theme.palette.mode).nestedPanelSubtle,
                    borderRadius: 1.5,
                    p: 1.25,
                  }}
                >
                  <Chip
                    label={f.policy}
                    size="small"
                    color={SEVERITY_TO_CHIP[f.severity] ?? "default"}
                    sx={{ height: 22, fontSize: "0.7rem", fontWeight: 600 }}
                  />
                  <Typography variant="body2" sx={{ flex: 1 }}>
                    {f.summary}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Box>

          {/* Proposed payment - editable */}
          {proposed.amount_cents !== undefined && (
            <Box>
              <SectionLabel>Proposed payment (drafted by Finance agent - edit if needed)</SectionLabel>
              <Box
                sx={{
                  border: "1px solid",
                  borderColor: "divider",
                  bgcolor: (theme) => surfaceTokens(theme.palette.mode).nestedPanelSubtle,
                  borderRadius: 1.5,
                  p: 2,
                }}
              >
                <Stack spacing={2}>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
                    <TextField
                      label="Amount (USD)"
                      type="number"
                      size="small"
                      fullWidth
                      value={amountDollars}
                      onChange={(e) => setAmountDollars(e.target.value)}
                      slotProps={{
                        htmlInput: { step: "0.01", style: { fontFamily: "var(--font-geist-mono)" } },
                        input: {
                          startAdornment: <InputAdornment position="start">$</InputAdornment>,
                        },
                      }}
                    />
                    <TextField
                      label="Due date"
                      type="date"
                      size="small"
                      fullWidth
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      slotProps={{ inputLabel: { shrink: true } }}
                    />
                  </Stack>
                  <TextField
                    label="Memo"
                    size="small"
                    fullWidth
                    value={memo}
                    onChange={(e) => setMemo(e.target.value)}
                  />
                  {proposed.payee && (
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                      Payee: <Box component="span" sx={{ color: "text.primary" }}>{proposed.payee}</Box>
                    </Typography>
                  )}
                  {proposed.summary && (
                    <Typography variant="caption" sx={{ color: "text.secondary", fontStyle: "italic", lineHeight: 1.5 }}>
                      Agent&rsquo;s rationale: {proposed.summary}
                    </Typography>
                  )}
                </Stack>
              </Box>
            </Box>
          )}

          {/* Agent reasoning */}
          {compliance && (
            <Box>
              <SectionLabel>Compliance agent reasoning</SectionLabel>
              <Box
                sx={{
                  border: "1px solid",
                  borderColor: "divider",
                  bgcolor: (theme) => surfaceTokens(theme.palette.mode).nestedPanelSubtle,
                  borderRadius: 1.5,
                  p: 1.5,
                }}
              >
                <Typography variant="body2" sx={{ lineHeight: 1.5, whiteSpace: "pre-wrap" }}>
                  {compliance.reasoning}
                </Typography>
              </Box>
            </Box>
          )}

          {/* Extracted snapshot */}
          {intake && (
            <Box>
              <SectionLabel>Extracted by Intake agent</SectionLabel>
              <Box
                component="pre"
                sx={{
                  m: 0,
                  border: "1px solid",
                  borderColor: "divider",
                  bgcolor: (theme) => surfaceTokens(theme.palette.mode).nestedPanelSubtle,
                  borderRadius: 1.5,
                  p: 1.5,
                  maxHeight: 180,
                  overflow: "auto",
                  fontSize: "0.7rem",
                  fontFamily: "var(--font-geist-mono)",
                  color: "text.secondary",
                  lineHeight: 1.5,
                }}
              >
                {JSON.stringify(intake.payload, null, 2)}
              </Box>
            </Box>
          )}

          {/* Approver note */}
          <Box>
            <SectionLabel>Your note (will appear in audit log)</SectionLabel>
            <TextField
              fullWidth
              multiline
              rows={2}
              size="small"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Box>
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button
          onClick={() => submit("reject")}
          disabled={submitting !== null}
          color="error"
          variant="outlined"
          startIcon={
            submitting === "reject" ? <CircularProgress size={14} color="inherit" /> : <CloseIcon />
          }
        >
          {submitting === "reject" ? "Rejecting…" : "Reject"}
        </Button>
        <Button
          onClick={() => submit("approve")}
          disabled={submitting !== null}
          color="success"
          variant="contained"
          startIcon={
            submitting === "approve" ? <CircularProgress size={14} color="inherit" /> : <CheckIcon />
          }
        >
          {submitting === "approve" ? "Approving…" : "Approve"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
