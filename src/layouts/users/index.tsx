// @ts-nocheck

import { useEffect, useMemo, useState } from "react";

import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";

import MDAlert from "components/MDAlert";
import MDBox from "components/MDBox";
import MDButton from "components/MDButton";
import MDInput from "components/MDInput";
import MDTypography from "components/MDTypography";

import DashboardLayout from "examples/LayoutContainers/DashboardLayout";
import DashboardNavbar from "examples/Navbars/DashboardNavbar";
import Footer from "examples/Footer";
import { LoginUserDto, UserDto } from "Dtos";
import { api } from "layouts/authentication/apiClient";
import { getAuthToken, isUserManagementRole } from "layouts/authentication/authService";

interface ManagedUser {
  id: number;
  name: string;
  surname: string;
  email: string;
  contactNumber: string;
  role: string;
  active: boolean | null;
}

const toManagedUser = (user: UserDto): ManagedUser => {
  if (
    !user ||
    !Number.isInteger(user.id) ||
    typeof user.Email !== "string" ||
    typeof user.Name !== "string" ||
    typeof user.Surname !== "string" ||
    typeof user.ContactNumber !== "string" ||
    typeof user.Role !== "string" ||
    (typeof user.Active !== "boolean" && user.Active !== null)
  ) {
    throw new Error("The users response contained an invalid user record.");
  }

  return {
    id: user.id,
    name: user.Name,
    surname: user.Surname,
    email: user.Email,
    contactNumber: user.ContactNumber,
    role: user.Role,
    active: user.Active,
  };
};

function UserManagement() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [search, setSearch] = useState("");
  const [isCheckingRole, setIsCheckingRole] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [roleError, setRoleError] = useState("");
  const [currentUserEmail, setCurrentUserEmail] = useState("");
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
  const [userToPromote, setUserToPromote] = useState<ManagedUser | null>(null);
  const [message, setMessage] = useState<{
    color: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let isMounted = true;

    const checkRole = async () => {
      let hasVerifiedRole = false;
      try {
        const token = await getAuthToken();
        const user = await api.get<LoginUserDto>("/user/user", token);
        if (!isMounted) {
          return;
        }

        hasVerifiedRole = true;
        const canManageUsers = isUserManagementRole(user.Role);
        setIsAuthorized(canManageUsers);
        if (!canManageUsers) {
          return;
        }

        setCurrentUserEmail(user.Email || "");
        const userList = await api.get<UserDto[] | null | undefined>("/user/users", token);
        if (userList == null) {
          setUsers([]);
          return;
        }
        if (!Array.isArray(userList)) {
          throw new Error("The users response was not a list.");
        }
        if (!isMounted) {
          return;
        }
        setUsers(userList.map(toManagedUser));
      } catch (error) {
        if (isMounted) {
          const errorMessage =
            error instanceof Error ? error.message : "Could not load user management data.";
          if (!hasVerifiedRole) {
            setRoleError(errorMessage);
          } else {
            console.error("Could not load user management list", error);
            setUsers([]);
          }
        }
      } finally {
        if (isMounted) {
          setIsCheckingRole(false);
        }
      }
    };

    checkRole();

    return () => {
      isMounted = false;
    };
  }, []);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return users;
    }

    return users.filter((user) =>
      `${user.name} ${user.surname} ${user.email} ${user.role}`.toLowerCase().includes(query)
    );
  }, [search, users]);

  const counts = useMemo(
    () => ({
      active: users.filter((user) => user.active === true).length,
      inactive: users.filter((user) => user.active === false).length,
      unknown: users.filter((user) => user.active === null).length,
    }),
    [users]
  );

  const updateStatus = async (user: ManagedUser, active: boolean) => {
    if (!isAuthorized || (user.active === true && !active && isSelf(user))) {
      return;
    }

    setUpdatingUserId(user.id);
    setMessage(null);

    try {
      const token = await getAuthToken();
      const action = active ? "activate" : "deactivate";
      const response = await api.post<boolean>(
        `/user/${action}/${encodeURIComponent(user.id)}`,
        undefined,
        token
      );
      if (response !== true) {
        throw new Error(`The server did not ${action} this account.`);
      }

      setUsers((currentUsers) =>
        currentUsers.map((currentUser) =>
          currentUser.id === user.id ? { ...currentUser, active } : currentUser
        )
      );
      setMessage({
        color: "success",
        text: active
          ? `${user.name} ${user.surname} has been approved and activated.`
          : `${user.name} ${user.surname}'s account has been deactivated.`,
      });
    } catch (error) {
      setMessage({
        color: "error",
        text: error instanceof Error ? error.message : "Could not update this account.",
      });
    } finally {
      setUpdatingUserId(null);
    }
  };

  const isSelf = (user: ManagedUser) =>
    Boolean(currentUserEmail) && user.email.toLowerCase() === currentUserEmail.toLowerCase();

  const makeAdmin = async () => {
    const user = userToPromote;
    if (
      !user ||
      !isAuthorized ||
      user.role.toUpperCase().replace(/^ROLE_/, "") !== "RECEPTIONIST"
    ) {
      return;
    }

    setUserToPromote(null);
    setUpdatingUserId(user.id);
    setMessage(null);

    try {
      const token = await getAuthToken();
      await api.post<void, undefined>(
        `/user/set/admin/${encodeURIComponent(user.id)}`,
        undefined,
        token
      );
      setUsers((currentUsers) =>
        currentUsers.map((currentUser) =>
          currentUser.id === user.id ? { ...currentUser, role: "ADMIN" } : currentUser
        )
      );
      setMessage({
        color: "success",
        text: `${user.name} ${user.surname} is now an admin.`,
      });
    } catch (error) {
      setMessage({
        color: "error",
        text: error instanceof Error ? error.message : "Could not make this user an admin.",
      });
    } finally {
      setUpdatingUserId(null);
    }
  };

  const getStatus = (user: ManagedUser) => {
    if (user.active === null) {
      return { label: "Unknown", color: "default" as const };
    }
    return user.active
      ? { label: "Active", color: "success" as const }
      : { label: "Inactive", color: "warning" as const };
  };

  if (isCheckingRole) {
    return (
      <DashboardLayout>
        <DashboardNavbar />
        <MDBox minHeight="60vh" display="flex" justifyContent="center" alignItems="center">
          <CircularProgress color="primary" />
        </MDBox>
        <Footer />
      </DashboardLayout>
    );
  }

  if (!isAuthorized) {
    return (
      <DashboardLayout>
        <DashboardNavbar />
        <MDBox pt={6} pb={3}>
          <Card>
            <MDBox p={3}>
              <MDTypography variant="h5" fontWeight="medium" mb={1}>
                User Management
              </MDTypography>
              <MDTypography variant="body2" color="text">
                {roleError || "This page is available to ADMIN and SUPER users only."}
              </MDTypography>
            </MDBox>
          </Card>
        </MDBox>
        <Footer />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <DashboardNavbar />
      <MDBox pt={6} pb={3}>
        <MDBox mb={3}>
          <MDTypography variant="h4" fontWeight="medium">
            User Management
          </MDTypography>
          <MDTypography variant="body2" color="text">
            Review signups and manage account access.
          </MDTypography>
        </MDBox>

        <MDAlert color="info" dismissible={false}>
          Inactive accounts, including new signups, can be approved and activated.
        </MDAlert>

        {message && (
          <MDBox mt={2}>
            <MDAlert color={message.color} dismissible onClose={() => setMessage(null)}>
              {message.text}
            </MDAlert>
          </MDBox>
        )}

        <MDBox mt={3} mb={2} display="flex" flexWrap="wrap" gap={2}>
          <Chip label={`${counts.active} active`} color="success" />
          <Chip label={`${counts.inactive} inactive`} color="warning" />
          {counts.unknown > 0 && <Chip label={`${counts.unknown} unknown`} />}
        </MDBox>

        <Card>
          <MDBox p={3}>
            <MDBox mb={3} maxWidth="24rem">
              <MDInput
                label="Search users"
                value={search}
                onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                  setSearch(event.target.value)
                }
                fullWidth
              />
            </MDBox>
            <TableContainer>
              <Table sx={{ width: "100%", minWidth: { xs: 0, md: 760 }, tableLayout: "fixed" }}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ width: { xs: "52%", md: "auto" }, px: { xs: 1, md: 2 } }}>
                      Name
                    </TableCell>
                    <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>Email</TableCell>
                    <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>
                      Contact
                    </TableCell>
                    <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>Role</TableCell>
                    <TableCell sx={{ width: { xs: "22%", md: "auto" }, px: { xs: 1, md: 2 } }}>
                      Status
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{ width: { xs: "26%", md: "auto" }, px: { xs: 1, md: 2 } }}
                    >
                      Action
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredUsers.map((user) => {
                    const status = getStatus(user);
                    return (
                      <TableRow key={user.id} hover>
                        <TableCell sx={{ px: { xs: 1, md: 2 }, verticalAlign: "middle" }}>
                          <MDTypography variant="button" display="block" fontWeight="medium">
                            {`${user.name} ${user.surname}`}
                          </MDTypography>
                          <MDTypography
                            variant="caption"
                            color="text"
                            sx={{ display: { xs: "block", md: "none" }, overflowWrap: "anywhere" }}
                          >
                            {user.email}
                          </MDTypography>
                          <MDTypography
                            variant="caption"
                            color="text"
                            sx={{ display: { xs: "block", md: "none" } }}
                          >
                            {user.contactNumber} | {user.role}
                          </MDTypography>
                        </TableCell>
                        <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>
                          {user.email}
                        </TableCell>
                        <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>
                          {user.contactNumber}
                        </TableCell>
                        <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>
                          {user.role}
                        </TableCell>
                        <TableCell sx={{ px: { xs: 1, md: 2 }, verticalAlign: "middle" }}>
                          <Chip label={status.label} color={status.color} size="small" />
                        </TableCell>
                        <TableCell
                          align="right"
                          sx={{ px: { xs: 1, md: 2 }, verticalAlign: "middle" }}
                        >
                          <MDBox
                            display="flex"
                            flexDirection="column"
                            alignItems={{ xs: "stretch", md: "flex-end" }}
                            gap={1}
                          >
                            <MDButton
                              variant={user.active === true ? "outlined" : "gradient"}
                              color={user.active === true ? "error" : "success"}
                              size="small"
                              fullWidth
                              sx={{ minWidth: 0, px: { xs: 1, md: 2 }, whiteSpace: "nowrap" }}
                              disabled={
                                updatingUserId !== null || (user.active === true && isSelf(user))
                              }
                              title={
                                user.active === true && isSelf(user)
                                  ? "You cannot deactivate your own account."
                                  : undefined
                              }
                              onClick={() => updateStatus(user, user.active !== true)}
                            >
                              {updatingUserId === user.id
                                ? "Updating..."
                                : user.active === true
                                ? "Deactivate"
                                : "Activate"}
                            </MDButton>
                            {user.role.toUpperCase().replace(/^ROLE_/, "") === "RECEPTIONIST" && (
                              <MDButton
                                variant="text"
                                color="primary"
                                size="small"
                                fullWidth
                                sx={{ minWidth: 0, px: { xs: 1, md: 2 }, whiteSpace: "nowrap" }}
                                disabled={updatingUserId !== null}
                                onClick={() => setUserToPromote(user)}
                              >
                                Make Admin
                              </MDButton>
                            )}
                          </MDBox>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {!filteredUsers.length && (
                    <TableRow>
                      <TableCell colSpan={6} align="center">
                        {search ? "No users match your search." : "No users found."}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </MDBox>
        </Card>
        <Dialog
          open={Boolean(userToPromote)}
          onClose={() => {
            if (updatingUserId === null) {
              setUserToPromote(null);
            }
          }}
          fullWidth
          maxWidth="xs"
        >
          <DialogTitle>Make user an admin?</DialogTitle>
          <DialogContent>
            This will grant {userToPromote?.name} {userToPromote?.surname} administrative access.
          </DialogContent>
          <DialogActions>
            <MDButton
              variant="text"
              color="dark"
              disabled={updatingUserId !== null}
              onClick={() => setUserToPromote(null)}
            >
              Cancel
            </MDButton>
            <MDButton
              variant="gradient"
              color="primary"
              disabled={updatingUserId !== null}
              onClick={makeAdmin}
            >
              Confirm
            </MDButton>
          </DialogActions>
        </Dialog>
      </MDBox>
      <Footer />
    </DashboardLayout>
  );
}

export default UserManagement;
