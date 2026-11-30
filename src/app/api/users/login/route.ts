import { NextResponse } from "next/server";
import clientPromise from "../../../../lib/mongodb";
import bcrypt from "bcryptjs";
import {
  createSessionToken,
  sessionCookieOptions,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
} from "../../../../lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const rawEmail = typeof body?.email === "string" ? body.email.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

      if (!rawEmail || !password) {
        return NextResponse.json({ message: "Email and password required" }, { status: 400 });
      }

      const client = await clientPromise;
      const db = client.db(process.env.MONGODB_DB);

      const escaped = rawEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const user =
        (await db.collection("users").findOne({ email: rawEmail })) ??
        (await db
          .collection("users")
          .findOne({ email: { $regex: `^${escaped}$`, $options: "i" } }));
      if (!user) {
        return NextResponse.json({ message: "User not found" }, { status: 404 });
      }

      if (typeof user.password !== "string" || !user.password) {
        return NextResponse.json({ message: "Invalid password" }, { status: 401 });
      }

      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        return NextResponse.json({ message: "Invalid password" }, { status: 401 });
      }

      // ✅ Convert _id and remove password
      const { password: _, ...userWithoutPassword } = user;
      const sanitizedUser = { ...userWithoutPassword, _id: user._id.toString() };

      // ✅ Issue a signed session cookie
      const token = await createSessionToken({
        id: sanitizedUser._id,
        email: user.email,
        name: user.name,
        role: user.role,
      });

      const res = NextResponse.json({
        message: "Login successful",
        user: sanitizedUser,
      });
      res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(SESSION_MAX_AGE));
      return res;
    } catch (error) {
      console.error("Login error:", error);
      const msg =
        error instanceof Error && error.message.includes("AUTH_SECRET")
          ? "Server auth secret (AUTH_SECRET) is not configured."
          : "Login failed";
      return NextResponse.json({ message: msg }, { status: 500 });
    }
  }
