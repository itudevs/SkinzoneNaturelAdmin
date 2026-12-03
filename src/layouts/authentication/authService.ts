import { auth } from "FirebaseLogic/firebase";

export const getAuthToken = async () => {
  await auth.authStateReady();

  const user = auth.currentUser;

  if (!user) {
    throw new Error("User is not authenticated");
  }

  return await user.getIdToken();
};

export const isAdminRole = (role: string | null | undefined) =>
  role?.toUpperCase().replace(/^ROLE_/, "") === "ADMIN";

export const isUserManagementRole = (role: string | null | undefined) =>
  ["ADMIN", "SUPER"].includes(role?.toUpperCase().replace(/^ROLE_/, "") || "");
