"use client";

import { useState } from "react";
import Image from "next/image";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import LoginIcon from "@mui/icons-material/Login";
import { api } from "../../lib/api";
import MuiThemeRegistry from "../components/MuiThemeRegistry";

const COOKIE_NAME = "session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function LoginForm() {
  const [email, setEmail] = useState("demo@meridian.com");
  const [password, setPassword] = useState("demo123");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await api.login(email, password);
      document.cookie = `${COOKIE_NAME}=${result.session}; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`;
      window.location.href = "/dashboard";
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(msg.includes("401") ? "Invalid email or password." : msg);
      setSubmitting(false);
    }
  };

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: "background.default",
        p: 3,
      }}
    >
      <Paper
        elevation={6}
        sx={{
          width: "100%",
          maxWidth: 400,
          overflow: "hidden",
          borderRadius: 2,
        }}
      >
        {/* Hero illustration */}
        <Box
          sx={{
            position: "relative",
            height: 160,
            width: "100%",
            bgcolor: "background.default",
          }}
        >
          <Image
            src="/agent.png"
            alt="AgentOrch"
            fill
            sizes="(max-width: 640px) 100vw, 400px"
            style={{ objectFit: "contain" }}
            priority
          />
        </Box>

        <Box sx={{ p: 3 }}>
          <Box sx={{ mb: 2.5 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1, fontSize: "1.05rem" }}>
              AgentOrch
            </Typography>
            <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 0.5 }}>
              Meridian Structural Consultants
            </Typography>
          </Box>

          <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
            Sign in
          </Typography>
          <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mb: 2 }}>
            Use the demo credentials below — no account creation needed.
          </Typography>

          <Stack component="form" onSubmit={onSubmit} spacing={2}>
            <TextField
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="username"
              size="small"
              fullWidth
            />
            <TextField
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              size="small"
              fullWidth
            />

            {error && (
              <Alert severity="error" sx={{ py: 0.5 }}>
                {error}
              </Alert>
            )}

            <Button
              type="submit"
              variant="contained"
              disabled={submitting}
              fullWidth
              startIcon={
                submitting ? (
                  <CircularProgress size={16} color="inherit" />
                ) : (
                  <LoginIcon sx={{ fontSize: 18 }} />
                )
              }
            >
              {submitting ? "Signing in…" : "Sign in"}
            </Button>
          </Stack>

          <Box
            sx={{
              mt: 2.5,
              p: 1.5,
              border: "1px solid",
              borderColor: "divider",
              borderRadius: 1,
              bgcolor: "background.default",
            }}
          >
            <Typography variant="caption" sx={{ fontWeight: 600, color: "text.primary" }}>
              Demo credentials
            </Typography>
            <Typography
              variant="caption"
              sx={{
                display: "block",
                mt: 0.5,
                fontFamily: "var(--font-geist-mono)",
                color: "text.secondary",
              }}
            >
              demo@meridian.com / demo123
            </Typography>
          </Box>
        </Box>
      </Paper>
    </Box>
  );
}

export default function LoginPage() {
  return (
    <MuiThemeRegistry>
      <LoginForm />
    </MuiThemeRegistry>
  );
}
