import { fireEvent, render, screen } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const signUp = vi.hoisted(() => vi.fn());
const replace = vi.hoisted(() => vi.fn());
const status = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

import StudentSignupPage from "./page";

beforeEach(() => {
  signUp.mockReset();
  replace.mockReset();
  status.mockReset().mockResolvedValue({ status: "expired" });
  vi.stubGlobal("fetch", vi.fn(async (url: string, options?: RequestInit) => {
    const body = url.endsWith("/request")
      ? await signUp(JSON.parse(String(options?.body)))
      : await status();
    return { ok: true, json: async () => body };
  }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it("offers only the approved email and password signup action", () => {
  render(<StudentSignupPage />);

  expect(screen.getByRole("button", { name: "회원가입" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Google로 계속하기" })).not.toBeInTheDocument();
  expect(screen.queryByText("또는")).not.toBeInTheDocument();
});

it("preserves the signup payload, callback, and success status", async () => {
  signUp.mockResolvedValue({ error: null });
  status.mockResolvedValue({ status: "pending" });
  render(<StudentSignupPage />);

  fireEvent.change(screen.getByLabelText("이메일"), { target: { value: "student@example.com" } });
  fireEvent.change(screen.getByLabelText("비밀번호"), { target: { value: "password123" } });
  fireEvent.click(screen.getByRole("button", { name: "회원가입" }));

  await vi.waitFor(() => expect(signUp).toHaveBeenCalledWith({
    email: "student@example.com",
    password: "password123",
  }));
  expect(await screen.findByRole("status")).toHaveTextContent(
    "휴대폰에서 인증해도 됩니다.",
  );
  expect(screen.getByRole("link", { name: "로그인하기" })).toHaveAttribute(
    "href",
    "/login",
  );
});

it("restores the waiting screen and shows confirmation from another device without logging in", async () => {
  vi.useFakeTimers();
  status.mockResolvedValueOnce({ status: "pending" }).mockResolvedValueOnce({ status: "pending" })
    .mockResolvedValue({ status: "confirmed" });
  render(<StudentSignupPage />);
  await act(async () => {});
  expect(screen.getByRole("status")).toHaveTextContent("휴대폰에서 인증해도 됩니다");
  await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
  expect(screen.getByRole("heading")).toHaveTextContent("이메일 인증이 완료되었습니다");
  expect(screen.getByRole("link", { name: "로그인하고 계속하기" })).toHaveAttribute("href", "/login");
  expect(replace).not.toHaveBeenCalled();
  const calls = status.mock.calls.length;
  await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
  expect(status).toHaveBeenCalledTimes(calls);
});

it("lets a waiting user return to the signup form to request another email", async () => {
  status.mockResolvedValue({ status: "pending" });
  render(<StudentSignupPage />);
  fireEvent.click(await screen.findByRole("button", { name: "인증 메일 다시 요청하기" }));
  expect(screen.getByLabelText("비밀번호")).toHaveValue("");
});

it("retries temporary status failures without reporting signup failure", async () => {
  vi.useFakeTimers();
  status.mockResolvedValueOnce({ status: "pending" }).mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue({ status: "confirmed" });
  render(<StudentSignupPage />);
  await act(async () => {});
  expect(screen.getByRole("alert")).toHaveTextContent("다시 연결");
  await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
  expect(screen.getByRole("heading")).toHaveTextContent("이메일 인증이 완료되었습니다");
});

it("stops checking after the receipt expires and gives a login path", async () => {
  vi.useFakeTimers();
  status.mockResolvedValueOnce({ status: "pending" }).mockResolvedValueOnce({ status: "pending" })
    .mockResolvedValue({ status: "expired" });
  render(<StudentSignupPage />);
  await act(async () => {});
  await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
  expect(screen.getByRole("status")).toHaveTextContent("자동 확인 시간이 종료되었습니다");
  const calls = status.mock.calls.length;
  await act(async () => { await vi.advanceTimersByTimeAsync(10000); });
  expect(status).toHaveBeenCalledTimes(calls);
  expect(screen.getByRole("link", { name: "로그인하기" })).toHaveAttribute("href", "/login");
});

it("locks signup while the request is pending", async () => {
  let finish!: (value: { error: null }) => void;
  signUp.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  render(<StudentSignupPage />);

  fireEvent.change(screen.getByLabelText("이메일"), { target: { value: "student@example.com" } });
  fireEvent.change(screen.getByLabelText("비밀번호"), { target: { value: "password123" } });
  fireEvent.click(screen.getByRole("button", { name: "회원가입" }));
  fireEvent.click(screen.getByRole("button", { name: "가입 중" }));

  expect(signUp).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "가입 중" })).toBeDisabled();

  finish({ error: null });
  expect(await screen.findByRole("status")).toBeVisible();
});

it("shows the password rule and unified account path before submission", () => {
  render(<StudentSignupPage />);

  expect(screen.getByRole("heading", { name: "회원가입" })).toBeInTheDocument();
  expect(screen.getByText("학생과 교사가 하나의 계정을 사용합니다.")).toBeVisible();
  expect(screen.getByText(/관리자가 기존 계정에 교사 권한을 추가/)).toBeVisible();
  expect(screen.getByText("비밀번호는 8자 이상 입력해 주세요.")).toBeVisible();
});

it("associates duplicate-email and weak-password errors with the relevant field in Korean", async () => {
  signUp
    .mockResolvedValueOnce({
      error: { code: "user_already_exists", message: "User already registered" },
    })
    .mockResolvedValueOnce({
      error: { code: "weak_password", message: "Password should be at least 8 characters" },
    });
  const view = render(<StudentSignupPage />);

  fireEvent.change(screen.getByLabelText("이메일"), { target: { value: "student@example.com" } });
  fireEvent.change(screen.getByLabelText("비밀번호"), { target: { value: "password123" } });
  fireEvent.click(screen.getByRole("button", { name: "회원가입" }));

  let alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("이미 가입된 이메일입니다. 로그인해 주세요.");
  expect(screen.getByLabelText("이메일")).toHaveAttribute("aria-describedby", alert.id);
  expect(screen.getByLabelText("비밀번호")).not.toHaveAttribute("aria-describedby", alert.id);

  view.unmount();
  render(<StudentSignupPage />);
  fireEvent.change(screen.getByLabelText("이메일"), { target: { value: "new@example.com" } });
  fireEvent.change(screen.getByLabelText("비밀번호"), { target: { value: "password123" } });
  fireEvent.click(screen.getByRole("button", { name: "회원가입" }));

  alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("비밀번호는 8자 이상 입력해 주세요.");
  expect(screen.getByLabelText("비밀번호")).toHaveAttribute("aria-describedby", alert.id);
  expect(screen.getByLabelText("이메일")).not.toHaveAttribute("aria-describedby", alert.id);
});
