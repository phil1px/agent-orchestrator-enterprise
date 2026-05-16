"use client";

import {
  Box,
  Button,
  Chip,
  CircularProgress,
  List,
  ListItem,
  Stack,
  Typography,
} from "@mui/material";
import BusinessIcon from "@mui/icons-material/Business";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import type { Invoice, InvoiceStatus, Task } from "../../lib/api";
import { STATUS_STYLES, cents } from "../../lib/api";

interface Props {
  invoices: Invoice[];
  tasks: Task[];
  selectedTaskId: number | null;
  onSelectTask: (id: number) => void;
  onStartInvoice: (id: number) => void;
  starting: number | null;
}

const STATUS_TO_COLOR: Record<InvoiceStatus, "default" | "info" | "warning" | "success" | "error"> = {
  pending: "default",
  running: "info",
  awaiting_approval: "warning",
  approved: "success",
  rejected: "error",
  blocked: "error",
};

export default function Queue({
  invoices,
  tasks,
  selectedTaskId,
  onSelectTask,
  onStartInvoice,
  starting,
}: Props) {
  const tasksByInvoice = new Map<number, Task[]>();
  for (const t of tasks) {
    if (!tasksByInvoice.has(t.invoice_id)) tasksByInvoice.set(t.invoice_id, []);
    tasksByInvoice.get(t.invoice_id)!.push(t);
  }

  const pendingApprovals = tasks.filter((t) => t.status === "awaiting_approval").length;

  return (
    <Box
      component="aside"
      sx={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        bgcolor: "background.paper",
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 1.5,
        overflow: "hidden",
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ px: 2, py: 1.25, borderBottom: "1px solid", borderColor: "divider" }}
      >
        <Typography
          variant="overline"
          sx={{ color: "text.secondary", fontSize: "0.7rem", letterSpacing: "0.08em" }}
        >
          Invoice Queue
        </Typography>
        {pendingApprovals > 0 && (
          <Chip
            size="small"
            color="warning"
            label={`${pendingApprovals} need approval`}
            sx={{ height: 20, fontSize: "0.7rem", fontWeight: 600 }}
          />
        )}
      </Stack>

      <List
        disablePadding
        sx={{ flex: 1, overflowY: "auto" }}
      >
        {invoices.map((inv) => {
          const invTasks = tasksByInvoice.get(inv.id) ?? [];
          const latest = invTasks[0];
          const status = latest?.status ?? inv.status;
          const isStarting = starting === inv.id;
          const isSelected = latest?.id === selectedTaskId;

          return (
            <ListItem
              key={inv.id}
              disableGutters
              sx={{
                display: "flex",
                flexDirection: "column",
                alignItems: "stretch",
                px: 2,
                py: 1.5,
                borderBottom: "1px solid",
                borderColor: "divider",
                bgcolor: isSelected ? "action.selected" : "transparent",
                "&:hover": { bgcolor: isSelected ? "action.selected" : "action.hover" },
                "&:last-child": { borderBottom: "none" },
              }}
            >
              <Stack direction="row" alignItems="flex-start" spacing={1.25}>
                <BusinessIcon sx={{ fontSize: 16, mt: 0.25, color: "text.secondary" }} />
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                    {inv.vendor}
                  </Typography>
                  <Stack direction="row" alignItems="center" spacing={0.75} sx={{ mt: 0.25, color: "text.secondary" }}>
                    <Typography variant="caption">{inv.project_code}</Typography>
                    <Typography variant="caption">·</Typography>
                    <Typography
                      variant="caption"
                      sx={{ fontFamily: "var(--font-geist-mono)", color: "text.primary", fontWeight: 500 }}
                    >
                      {cents(inv.amount_cents)}
                    </Typography>
                    {!inv.vendor_w9_on_file && (
                      <Chip
                        size="small"
                        color="error"
                        label="no W-9"
                        variant="outlined"
                        sx={{ height: 16, fontSize: "0.6rem", "& .MuiChip-label": { px: 0.6 } }}
                      />
                    )}
                  </Stack>

                  <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 1 }} flexWrap="wrap">
                    <Chip
                      size="small"
                      color={STATUS_TO_COLOR[status]}
                      label={STATUS_STYLES[status].label}
                      variant={status === "approved" || status === "awaiting_approval" ? "filled" : "outlined"}
                      sx={{ height: 20, fontSize: "0.65rem", fontWeight: 600 }}
                    />
                    <Button
                      size="small"
                      variant="contained"
                      color="primary"
                      onClick={() => onStartInvoice(inv.id)}
                      disabled={isStarting}
                      startIcon={
                        isStarting ? (
                          <CircularProgress size={11} color="inherit" />
                        ) : (
                          <PlayArrowIcon sx={{ fontSize: 14 }} />
                        )
                      }
                      sx={{
                        py: 0.25,
                        px: 1,
                        fontSize: "0.7rem",
                        minWidth: 0,
                        textTransform: "none",
                      }}
                    >
                      {isStarting ? "Starting…" : latest ? "Run again" : "Start workflow"}
                    </Button>
                    {latest && (
                      <Button
                        size="small"
                        variant="text"
                        onClick={() => onSelectTask(latest.id)}
                        endIcon={<OpenInNewIcon sx={{ fontSize: 12 }} />}
                        sx={{
                          py: 0.25,
                          px: 0.75,
                          fontSize: "0.7rem",
                          minWidth: 0,
                          color: isSelected ? "primary.light" : "text.secondary",
                        }}
                      >
                        view #{latest.id}
                      </Button>
                    )}
                  </Stack>
                </Box>
              </Stack>
            </ListItem>
          );
        })}
      </List>
    </Box>
  );
}
