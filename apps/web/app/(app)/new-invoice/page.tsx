"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControlLabel,
  InputAdornment,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import SendIcon from "@mui/icons-material/Send";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import { api } from "../../../lib/api";
import { useToast } from "../../components/Toast";
import PageHeader from "../../components/PageHeader";

interface Template {
  label: string;
  vendor: string;
  project_code: string;
  amount_dollars: string;
  vendor_w9_on_file: boolean;
  raw_text: string;
}

const TEMPLATES: Template[] = [
  {
    label: "Clean topo survey",
    vendor: "Hartwell Surveying LLC",
    project_code: "BLDG-2025-2018",
    amount_dollars: "1875.00",
    vendor_w9_on_file: true,
    raw_text:
      "INVOICE #HS-9112\n" +
      "Bill to: Meridian Structural Consultants, Inc.\n" +
      "Project: BLDG-2025-2018 (Lakeshore Mixed-Use)\n" +
      "\n" +
      "Topographic survey, 3.1-acre site:\n" +
      "  - Field crew, 2 days @ $850/day            $1,700.00\n" +
      "  - Drafting and deliverables                  $175.00\n" +
      "                                  Total      $1,875.00\n" +
      "Net 30 from invoice date.\n" +
      "W-9 on file: yes.",
  },
  {
    label: "Padded total (anomaly)",
    vendor: "Beacon Welding & Fabrication",
    project_code: "BLDG-2025-1099",
    amount_dollars: "5400.00",
    vendor_w9_on_file: true,
    raw_text:
      "INVOICE BWF-1244\n" +
      "Beacon Welding & Fabrication - Meridian Structural Consultants\n" +
      "Project BLDG-2025-1099 - Civic Plaza Phase II\n" +
      "\n" +
      "  - Steel fabrication, shop labor      $2,800.00\n" +
      "  - Field welding, 1 crew x 2 days     $1,600.00\n" +
      "  - Consumables                          $200.00\n" +
      "                       Total Due      $5,400.00\n" +
      "Net 30. W-9 on file: yes.",
  },
  {
    label: "Missing W-9 (blocked)",
    vendor: "Polaris Drafting LLC",
    project_code: "BLDG-2025-1142",
    amount_dollars: "2150.00",
    vendor_w9_on_file: false,
    raw_text:
      "Polaris Drafting LLC - Invoice #PD-0089\n" +
      "Client: Meridian Structural Consultants\n" +
      "Project: BLDG-2025-1142\n" +
      "\n" +
      "Foundation detail drawings, 12 sheets       $2,150.00\n" +
      "                                Total      $2,150.00\n" +
      "Note: New vendor - W-9 has not yet been provided.\n" +
      "Please remit upon receipt.",
  },
];

function isFormValid(vendor: string, amount: string, raw: string) {
  return vendor.trim().length > 0 && parseFloat(amount) > 0 && raw.trim().length > 0;
}

export default function NewInvoicePage() {
  const router = useRouter();
  const toast = useToast();

  const [mounted, setMounted] = useState(false);
  const [vendor, setVendor] = useState("");
  const [projectCode, setProjectCode] = useState("");
  const [amountDollars, setAmountDollars] = useState("");
  const [w9, setW9] = useState(true);
  const [rawText, setRawText] = useState("");
  const [autostart, setAutostart] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const applyTemplate = (t: Template) => {
    setVendor(t.vendor);
    setProjectCode(t.project_code);
    setAmountDollars(t.amount_dollars);
    setW9(t.vendor_w9_on_file);
    setRawText(t.raw_text);
  };

  const reset = () => {
    setVendor("");
    setProjectCode("");
    setAmountDollars("");
    setW9(true);
    setRawText("");
    setAutostart(true);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid(vendor, amountDollars, rawText)) return;
    setSubmitting(true);
    try {
      const created = await api.createInvoice({
        vendor: vendor.trim(),
        project_code: projectCode.trim(),
        raw_text: rawText,
        amount_cents: Math.round(parseFloat(amountDollars) * 100),
        vendor_w9_on_file: w9,
      });
      toast.success(`Invoice created for ${vendor.trim()}`);
      if (autostart) {
        const task = await api.startInvoice(created.id);
        toast.info(`Workflow started (task #${task.id})`);
        router.push(`/queue?task=${task.id}`);
      } else {
        reset();
        router.push("/queue");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (!mounted) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", flex: 1 }}>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          Loading…
        </Typography>
      </Box>
    );
  }

  const formValid = isFormValid(vendor, amountDollars, rawText);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      <PageHeader
        title="New Invoice"
        subtitle="Submit a subcontractor invoice for the agents to process."
      />

      <Box sx={{ flex: 1, overflowY: "auto", p: { xs: 2, md: 3 } }}>
        <Stack
          component="form"
          onSubmit={submit}
          spacing={3}
          sx={{ maxWidth: 720, mx: "auto" }}
        >
          {/* Templates */}
          <Box>
            <Typography
              variant="overline"
              sx={{ color: "text.secondary", fontSize: "0.7rem", letterSpacing: "0.08em" }}
            >
              Quick templates
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mt: 0.75, rowGap: 1 }}>
              {TEMPLATES.map((t) => (
                <Chip
                  key={t.label}
                  icon={<AutoAwesomeIcon sx={{ fontSize: 14 }} />}
                  label={t.label}
                  onClick={() => applyTemplate(t)}
                  variant="outlined"
                  size="small"
                  clickable
                />
              ))}
            </Stack>
          </Box>

          {/* Vendor + project */}
          <Box
            sx={{
              display: "grid",
              gap: 2,
              gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" },
            }}
          >
            <TextField
              label="Vendor"
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              placeholder="e.g. Hartwell Surveying LLC"
              size="small"
              fullWidth
            />
            <TextField
              label="Project code"
              value={projectCode}
              onChange={(e) => setProjectCode(e.target.value)}
              placeholder="BLDG-2025-XXXX"
              size="small"
              fullWidth
              slotProps={{
                input: {
                  sx: { fontFamily: "var(--font-geist-mono)" },
                },
              }}
            />
          </Box>

          {/* Amount + W-9 */}
          <Box
            sx={{
              display: "grid",
              gap: 2,
              gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" },
              alignItems: "center",
            }}
          >
            <TextField
              label="Amount (USD)"
              type="number"
              value={amountDollars}
              onChange={(e) => setAmountDollars(e.target.value)}
              placeholder="0.00"
              size="small"
              fullWidth
              slotProps={{
                input: {
                  startAdornment: <InputAdornment position="start">$</InputAdornment>,
                  sx: { fontFamily: "var(--font-geist-mono)" },
                },
                htmlInput: { step: "0.01", min: "0" },
              }}
            />
            <FormControlLabel
              control={
                <Switch checked={w9} onChange={(e) => setW9(e.target.checked)} />
              }
              label="Vendor W-9 on file"
            />
          </Box>

          {/* Raw text */}
          <TextField
            label="Invoice text (what the Intake Agent reads)"
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste the invoice text here. Include vendor, project code, line items, total, and W-9 reference."
            multiline
            rows={12}
            fullWidth
            slotProps={{
              input: {
                sx: {
                  fontFamily: "var(--font-geist-mono)",
                  fontSize: "0.8rem",
                  lineHeight: 1.5,
                },
              },
            }}
          />

          {/* Auto-start */}
          <FormControlLabel
            control={
              <Switch
                checked={autostart}
                onChange={(e) => setAutostart(e.target.checked)}
              />
            }
            label="Start the workflow immediately and jump to the Queue"
          />

          {/* Actions */}
          <Stack
            direction="row"
            spacing={1.5}
            justifyContent="flex-end"
            sx={{ borderTop: "1px solid", borderColor: "divider", pt: 2.5 }}
          >
            <Button onClick={reset} disabled={submitting} color="inherit">
              Reset
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={submitting || !formValid}
              startIcon={
                submitting ? (
                  <CircularProgress size={16} color="inherit" />
                ) : (
                  <SendIcon sx={{ fontSize: 18 }} />
                )
              }
            >
              {submitting
                ? autostart
                  ? "Starting…"
                  : "Saving…"
                : autostart
                  ? "Submit & process"
                  : "Save invoice"}
            </Button>
          </Stack>
        </Stack>
      </Box>
    </Box>
  );
}
