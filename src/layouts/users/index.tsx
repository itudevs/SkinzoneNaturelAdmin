// @ts-nocheck

import { useEffect, useMemo, useState } from "react";

import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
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
  const [usersError, setUsersError] = useState("");
  const [currentUserEmail, setCurrentUserEmail] = useState("");
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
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
        const userList = await api.get<UserDto[]>("/user/users", token);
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
            setUsersError(errorMessage);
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

        {usersError && (
          <MDBox mt={2}>
            <MDAlert color="error" dismissible={false}>
              {usersError}
            </MDAlert>
          </MDBox>
        )}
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
              <Table sx={{ minWidth: 760 }}>
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>Email</TableCell>
                    <TableCell>Contact</TableCell>
                    <TableCell>Role</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align="right">Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredUsers.map((user) => (
                    <TableRow key={user.id} hover>
                      <TableCell>{`${user.name} ${user.surname}`}</TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>{user.contactNumber}</TableCell>
                      <TableCell>{user.role}</TableCell>
                      <TableCell>
                        <Chip
                          label={getStatus(user).label}
                          color={getStatus(user).color}
                          size="small"
                        />
                      </TableCell>
                      <TableCell align="right">
                        <MDButton
                          variant={user.active === true ? "outlined" : "gradient"}
                          color={user.active === true ? "error" : "success"}
                          size="small"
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
                            : "Approve / activate"}
                        </MDButton>
                      </TableCell>
                    </TableRow>
                  ))}
                  {!filteredUsers.length && !usersError && (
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
      </MDBox>
      <Footer />
    </DashboardLayout>
  );
}

export default UserManagement;
