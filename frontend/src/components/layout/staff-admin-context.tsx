"use client";

import { createContext } from "react";

// Supplied only after the protected layout verifies /api/me.
export const StaffAdminContext = createContext(false);
