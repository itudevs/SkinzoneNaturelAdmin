// @ts-nocheck
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

/**
=========================================================
* Material Dashboard 2 React - v2.2.0
=========================================================

* Product Page: https://www.creative-tim.com/product/material-dashboard-react
* Copyright 2023 Creative Tim (https://www.creative-tim.com)

Coded by www.creative-tim.com

 =========================================================

* The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
*/

// @mui material components
import Card from "@mui/material/Card";

// Material Dashboard 2 React components
import MDBox from "components/MDBox";
import MDTypography from "components/MDTypography";
import MDInput from "components/MDInput";
import MDButton from "components/MDButton";
import MDAlert from "components/MDAlert";

// Authentication layout components
import CoverLayout from "layouts/authentication/components/CoverLayout";
import { api } from "layouts/authentication/apiClient";

// Images
import bgImage from "assets/images/bg-reset-cover.jpeg";

function Cover() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!email.trim()) {
      setMessage({ color: "error", text: "Enter the email address for your account." });
      return;
    }

    setIsSubmitting(true);
    const requestStartedAt = Date.now();
    try {
      await api.get<unknown>(`/user/reset/send/email?email=${encodeURIComponent(email.trim())}`);

      const remainingWait = Math.max(0, 15000 - (Date.now() - requestStartedAt));
      if (remainingWait > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, remainingWait));
      }

      navigate("/authentication/sign-in", {
        replace: true,
        state: { passwordResetEmailSent: true },
      });
    } catch (error) {
      const text =
        error instanceof Error ? error.message : "Could not send the password reset email.";
      setMessage({ color: "error", text });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <CoverLayout image={bgImage} hideBranding greenTheme>
      <Card>
        <MDBox
          variant="gradient"
          bgColor="primary"
          borderRadius="lg"
          coloredShadow="success"
          mx={2}
          mt={-3}
          p={3}
          mb={1}
          textAlign="center"
        >
          <MDTypography variant="h4" fontWeight="medium" color="white" mt={1}>
            Reset Password
          </MDTypography>
          <MDTypography display="block" variant="button" color="white" my={1}>
            Enter your account email to receive a password reset link.
          </MDTypography>
        </MDBox>
        <MDBox pt={4} pb={3} px={3}>
          <MDBox component="form" role="form" onSubmit={handleSubmit}>
            {message && (
              <MDBox mb={3}>
                <MDAlert color={message.color} dismissible onClose={() => setMessage(null)}>
                  {message.text}
                </MDAlert>
              </MDBox>
            )}
            <MDBox mb={4}>
              <MDInput
                type="email"
                label="Email"
                variant="standard"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                fullWidth
              />
            </MDBox>
            <MDBox mt={6} mb={1}>
              <MDButton
                type="submit"
                variant="gradient"
                color="primary"
                disabled={isSubmitting}
                fullWidth
              >
                {isSubmitting ? "Sending..." : "Send reset email"}
              </MDButton>
            </MDBox>
            <MDTypography
              component={Link}
              to="/authentication/sign-in"
              variant="button"
              color="primary"
              fontWeight="medium"
              display="block"
              textAlign="center"
            >
              Back to sign in
            </MDTypography>
            <MDTypography display="block" variant="caption" color="text" textAlign="center" mt={2}>
              Copyright Skinzone Naturel. Developed by StackedTech PTY (LTD)
            </MDTypography>
          </MDBox>
        </MDBox>
      </Card>
    </CoverLayout>
  );
}

export default Cover;
