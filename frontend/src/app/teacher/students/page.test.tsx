import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const navigation = vi.hoisted(() => ({
  search: "",
  pathname: "/teacher/students",
  push: vi.fn(),
  replace: vi.fn(),
}));
const client = vi.hoisted(() => {
  class TestApiClientError extends Error {
    constructor(public readonly code: string, message: string) {
      super(message);
    }
  }
  return {
    api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
    ApiClientError: TestApiClientError,
  };
});

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => navigation,
  useSearchParams: () => new URLSearchParams(navigation.search),
}));
vi.mock("@/lib/api/client", () => client);

import TeacherStudentsPage, {
  TeacherStudentsManager,
  calculateInternationalAge,
} from "./page";

const student = (overrides: Record<string, unknown> = {}) => ({
  user_id: "00000000-0000-4000-8000-000000000401",
  email: "student@example.test",
  name: "김학생",
  birth_date: "2012-04-03",
  phone: "01012345678",
  guardian_phone: "01098765432",
  include_in_statistics: true,
  staff_role: null,
  ...overrides,
});

const page = (
  items = [student()],
  next_cursor: string | null = null,
  can_promote = false,
) => ({
  items,
  next_cursor,
  page_size: 50,
  can_promote,
});

it("deletes only after administrator confirmation and refreshes the student list", async () => {
  client.api.get.mockResolvedValueOnce(page([student()], null, true)).mockResolvedValue(page([], null, true));
  client.api.delete.mockResolvedValue(undefined);
  render(<TeacherStudentsPage />);
  await screen.findAllByText("김학생");
  fireEvent.click(screen.getAllByRole("button", { name: "김학생 수정" })[0]);
  fireEvent.click(screen.getByRole("button", { name: "학생 삭제" }));
  const confirmation = screen.getByRole("alertdialog");
  expect(confirmation).toHaveTextContent("student@example.test");
  expect(confirmation).toHaveTextContent("모든 출결 기록을 영구 삭제");
  expect(client.api.delete).not.toHaveBeenCalled();
  fireEvent.click(within(confirmation).getByRole("button", { name: "취소" }));
  expect(client.api.delete).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "학생 삭제" }));
  fireEvent.click(screen.getByRole("button", { name: "영구 삭제" }));
  await vi.waitFor(() => expect(client.api.delete).toHaveBeenCalledWith(`/api/admin/students/${student().user_id}`));
  expect(await screen.findByText("조건에 맞는 학생이 없습니다.")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

it("keeps the confirmation open after deletion failure and prevents duplicate pending requests", async () => {
  client.api.get.mockResolvedValue(page([student()], null, true));
  let reject!: (error: Error) => void;
  client.api.delete.mockReturnValue(new Promise((_, fail) => { reject = fail; }));
  render(<TeacherStudentsPage />);
  await screen.findAllByText("김학생");
  fireEvent.click(screen.getAllByRole("button", { name: "김학생 수정" })[0]);
  fireEvent.click(screen.getByRole("button", { name: "학생 삭제" }));
  fireEvent.click(screen.getByRole("button", { name: "영구 삭제" }));
  expect(screen.getByRole("button", { name: "삭제 중…" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "삭제 중…" }));
  expect(client.api.delete).toHaveBeenCalledTimes(1);
  await act(async () => reject(new client.ApiClientError("STUDENT_DELETE_PROTECTED", "삭제할 수 없는 계정입니다.")));
  expect(within(screen.getByRole("alertdialog")).getByRole("alert")).toHaveTextContent("삭제할 수 없는 계정입니다.");
  expect(screen.getByRole("button", { name: "영구 삭제" })).toBeEnabled();
});

it.each([false, true])("hides deletion for a teacher actor or protected staff account (admin=%s)", async (admin) => {
  client.api.get.mockResolvedValue(page([student({ staff_role: admin ? "teacher" : null })], null, admin));
  render(<TeacherStudentsPage />);
  await screen.findAllByText("김학생");
  fireEvent.click(screen.getAllByRole("button", { name: "김학생 수정" })[0]);
  expect(screen.queryByRole("button", { name: "학생 삭제" })).not.toBeInTheDocument();
});

afterEach(() => {
  Object.values(client.api).forEach((mock) => mock.mockReset());
  navigation.search = "";
  navigation.push.mockReset();
  navigation.replace.mockReset();
});

it("renders equivalent semantic desktop rows and mobile cards without student numbers or UUID text", async () => {
  client.api.get.mockResolvedValue(page());
  render(<TeacherStudentsPage />);

  expect(screen.getByRole("status")).toHaveTextContent("학생 목록을 불러오고 있습니다.");
  const table = await screen.findByRole("table", { name: "학생 목록" });
  const cards = screen.getByRole("list", { name: "모바일 학생 목록" });
  for (const region of [table, cards]) {
    expect(within(region).getByText("김학생")).toBeInTheDocument();
    expect(within(region).getByText("만 14세")).toBeInTheDocument();
    expect(within(region).getByText("01012345678")).toBeInTheDocument();
    expect(within(region).getByText("01098765432")).toBeInTheDocument();
    expect(within(region).getByText("통계 포함")).toBeInTheDocument();
  }
  expect(screen.queryByText(/00000000-0000-4000/)).not.toBeInTheDocument();
  expect(screen.queryByText("학생번호")).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "학생 추가" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /삭제|비활성|로그인 차단/ })).not.toBeInTheDocument();
  expect(client.api.get).toHaveBeenCalledWith(
    "/api/teacher/students?statistics=all&page_size=50",
  );
});

it("shows read-only staff status badges in both desktop and mobile student lists", async () => {
  client.api.get.mockResolvedValue(page([
    student({ staff_role: "teacher" }),
    student({
      user_id: "00000000-0000-4000-8000-000000000402",
      name: "관리자 학생",
      staff_role: "admin",
    }),
  ]));
  render(<TeacherStudentsPage />);

  const table = await screen.findByRole("table", { name: "학생 목록" });
  const cards = screen.getByRole("list", { name: "모바일 학생 목록" });
  for (const region of [table, cards]) {
    expect(within(region).getByText("교사")).toBeInTheDocument();
    expect(within(region).getByText("관리자")).toBeInTheDocument();
  }
});

it("keeps promotion hidden for an ordinary teacher", async () => {
  client.api.get.mockResolvedValue(page());
  render(<TeacherStudentsPage />);

  await screen.findAllByText("김학생");
  fireEvent.click(screen.getAllByRole("button", { name: "김학생 수정" })[0]);

  expect(screen.queryByRole("button", { name: "교사 권한 추가" })).not.toBeInTheDocument();
});

it("confirms an admin promotion, disables the pending action, and updates the editor and both lists in place", async () => {
  let resolvePromotion: (value: ReturnType<typeof student>) => void = () => undefined;
  client.api.get.mockResolvedValue(page([student()], null, true));
  client.api.post.mockImplementation(() => new Promise((resolve) => { resolvePromotion = resolve; }));
  render(<TeacherStudentsPage />);

  await screen.findAllByText("김학생");
  fireEvent.click(screen.getAllByRole("button", { name: "김학생 수정" })[0]);
  fireEvent.click(screen.getByRole("button", { name: "교사 권한 추가" }));
  expect(await screen.findByRole("alertdialog", { name: "교사 권한 추가" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "권한 추가" }));

  await vi.waitFor(() => expect(client.api.post).toHaveBeenCalledWith(
    "/api/admin/students/00000000-0000-4000-8000-000000000401/promote-to-teacher",
    {},
  ));
  const pendingConfirmation = screen.getByRole("button", { name: "권한 추가 중…" });
  expect(screen.getByRole("alertdialog", { name: "교사 권한 추가" })).toBeInTheDocument();
  expect(pendingConfirmation).toBeDisabled();
  expect(pendingConfirmation.querySelector('[data-slot="spinner"][data-icon="inline-start"]')).not.toBeNull();
  expect(screen.getByRole("button", { name: "취소" })).toBeDisabled();

  await act(async () => {
    resolvePromotion(student({ staff_role: "teacher" }));
    await Promise.resolve();
  });

  await vi.waitFor(() => expect(screen.queryByRole("button", { name: /교사 권한 추가|권한 추가 중/ })).not.toBeInTheDocument());
  expect(screen.getAllByText("교사")).toHaveLength(3);
  const editor = screen.getByRole("dialog", { name: "김학생 학생 정보 수정" });
  expect(editor).toBeInTheDocument();
  const updatedStatus = within(editor).getByText("교사");
  await vi.waitFor(() => expect(updatedStatus).toHaveFocus());
});

it("preserves unsaved edits and surfaces a promotion error in the open editor", async () => {
  client.api.get.mockResolvedValue(page([student()], null, true));
  client.api.post.mockRejectedValue(new client.ApiClientError("REQUEST_FAILED", "승격하지 못했습니다."));
  render(<TeacherStudentsPage />);

  await screen.findAllByText("김학생");
  fireEvent.click(screen.getAllByRole("button", { name: "김학생 수정" })[0]);
  fireEvent.change(screen.getByLabelText("이름"), { target: { value: "수정 보존 이름" } });
  fireEvent.click(screen.getByRole("button", { name: "교사 권한 추가" }));
  fireEvent.click(await screen.findByRole("button", { name: "권한 추가" }));

  const sheet = await screen.findByRole("dialog", { name: "김학생 학생 정보 수정" });
  expect(await within(sheet).findByRole("alert")).toHaveTextContent("승격하지 못했습니다.");
  expect(within(sheet).getByLabelText("이름")).toHaveValue("수정 보존 이름");
});

it("preserves unsaved edits when promotion reports a staff role conflict", async () => {
  client.api.get.mockResolvedValue(page([student()], null, true));
  client.api.post.mockRejectedValue(new client.ApiClientError(
    "STUDENT_STAFF_ROLE_CONFLICT",
    "관리자 계정은 교사로 승격할 수 없습니다.",
  ));
  render(<TeacherStudentsPage />);

  await screen.findAllByText("김학생");
  fireEvent.click(screen.getAllByRole("button", { name: "김학생 수정" })[0]);
  fireEvent.change(screen.getByLabelText("이름"), { target: { value: "충돌 뒤에도 보존" } });
  fireEvent.click(screen.getByRole("button", { name: "교사 권한 추가" }));
  fireEvent.click(await screen.findByRole("button", { name: "권한 추가" }));

  const sheet = await screen.findByRole("dialog", { name: "김학생 학생 정보 수정" });
  expect(await within(sheet).findByRole("alert")).toHaveTextContent(
    "관리자 계정은 교사로 승격할 수 없습니다.",
  );
  expect(within(sheet).getByLabelText("이름")).toHaveValue("충돌 뒤에도 보존");
});

it("calculates Seoul-date international age immediately before and on the birthday", () => {
  expect(calculateInternationalAge("2012-04-03", "2026-04-02")).toBe(13);
  expect(calculateInternationalAge("2012-04-03", "2026-04-03")).toBe(14);
  expect(calculateInternationalAge("2012-04-03", "2026-04-04")).toBe(14);
});

it("normalizes URL state, preserves valid filters and cursor, then clears cursor on new filters", async () => {
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
  navigation.search = "query=%20%20%EA%B9%80%20%20%ED%95%99%EC%83%9D%20%20&statistics=excluded&cursor=opaque-cursor";
  client.api.get.mockResolvedValue(page([]));
  render(<TeacherStudentsPage />);

  await screen.findByText("조건에 맞는 학생이 없습니다.");
  expect(client.api.get).toHaveBeenCalledWith(
    "/api/teacher/students?query=%EA%B9%80+%ED%95%99%EC%83%9D&statistics=excluded&cursor=opaque-cursor&page_size=50",
  );
  expect(screen.getByLabelText("학생 검색")).toHaveValue("김 학생");
  expect(screen.getByLabelText("통계 상태")).toHaveTextContent("통계 제외");

  fireEvent.change(screen.getByLabelText("학생 검색"), { target: { value: "  이   학생  " } });
  fireEvent.click(screen.getByLabelText("통계 상태"));
  fireEvent.click(await screen.findByRole("option", { name: "통계 포함" }));
  fireEvent.submit(screen.getByRole("form", { name: "학생 검색 및 필터" }));
  expect(navigation.push).toHaveBeenCalledWith(
    "/teacher/students?query=%EC%9D%B4+%ED%95%99%EC%83%9D&statistics=included",
  );
  expect(navigation.push.mock.calls[0][0]).not.toContain("cursor");
});

it("normalizes duplicate and invalid URL values to safe defaults", async () => {
  navigation.search = "query=a&query=b&statistics=invalid&cursor=one&cursor=two";
  client.api.get.mockResolvedValue(page([]));
  render(<TeacherStudentsPage />);

  await screen.findByText("조건에 맞는 학생이 없습니다.");
  expect(client.api.get).toHaveBeenCalledWith(
    "/api/teacher/students?statistics=all&page_size=50",
  );
  expect(navigation.replace).toHaveBeenCalledWith("/teacher/students?statistics=all");
});

it("renders retryable error and empty states", async () => {
  client.api.get
    .mockRejectedValueOnce(new client.ApiClientError("REQUEST_FAILED", "학생 목록을 불러오지 못했습니다."))
    .mockResolvedValueOnce(page([]));
  render(<TeacherStudentsPage />);

  expect(await screen.findByRole("alert")).toHaveTextContent("학생 목록을 불러오지 못했습니다.");
  fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
  expect(await screen.findByText("조건에 맞는 학생이 없습니다.")).toBeInTheDocument();
});

it.each([
  ["AUTH_REQUIRED", "/login"],
  ["FORBIDDEN", "/student"],
])("redirects %s and keeps terminal auth ahead of old responses", async (code, destination) => {
  let resolveOld: (value: ReturnType<typeof page>) => void = () => undefined;
  client.api.get
    .mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }))
    .mockRejectedValueOnce(new client.ApiClientError(code, "접근할 수 없습니다."));
  const view = render(<TeacherStudentsManager initialSearch="" />);
  await vi.waitFor(() => expect(client.api.get).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole("button", { name: "새로고침" }));
  await vi.waitFor(() => expect(navigation.replace).toHaveBeenCalledWith(destination));

  await act(async () => {
    resolveOld(page([student({ name: "늦게 온 학생" })]));
    await Promise.resolve();
  });
  expect(screen.queryByText("늦게 온 학생")).not.toBeInTheDocument();
  view.unmount();
});

it("ignores stale list responses and completions after unmount", async () => {
  let resolveFirst: (value: ReturnType<typeof page>) => void = () => undefined;
  let resolveSecond: (value: ReturnType<typeof page>) => void = () => undefined;
  client.api.get
    .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
    .mockImplementationOnce(() => new Promise((resolve) => { resolveSecond = resolve; }));
  const view = render(<TeacherStudentsPage />);
  await vi.waitFor(() => expect(client.api.get).toHaveBeenCalledTimes(1));
  fireEvent.click(screen.getByRole("button", { name: "새로고침" }));
  await vi.waitFor(() => expect(client.api.get).toHaveBeenCalledTimes(2));
  await act(async () => {
    resolveSecond(page([student({ name: "최신 학생" })]));
    await Promise.resolve();
  });
  expect(await screen.findAllByText("최신 학생")).toHaveLength(2);
  await act(async () => {
    resolveFirst(page([student({ name: "오래된 학생" })]));
    await Promise.resolve();
  });
  expect(screen.queryByText("오래된 학생")).not.toBeInTheDocument();
  view.unmount();
});

it("uses an opaque next cursor without inventing totals", async () => {
  client.api.get
    .mockResolvedValueOnce(page([student()], "next opaque/+="))
    .mockResolvedValueOnce(page([student({ name: "다음 학생" })]));
  render(<TeacherStudentsPage />);
  await screen.findAllByText("김학생");
  expect(screen.queryByText(/총 \d+|\d+ \/ \d+ 페이지/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "다음 학생" }));
  expect(navigation.push).toHaveBeenCalledWith(
    "/teacher/students?statistics=all&cursor=next+opaque%2F%2B%3D",
  );
});

it("prefills an editor, validates inline, and sends only a normalized complete PATCH", async () => {
  client.api.get
    .mockResolvedValueOnce(page())
    .mockResolvedValueOnce(page([student({
      name: "수정 학생",
      phone: "01022223333",
      guardian_phone: "01044445555",
      include_in_statistics: false,
    })]));
  client.api.patch.mockResolvedValue(student({ include_in_statistics: false }));
  render(<TeacherStudentsPage />);
  await screen.findAllByText("김학생");
  fireEvent.click(screen.getAllByRole("button", { name: "김학생 수정" })[0]);

  expect(screen.getByLabelText("계정 이메일")).toHaveValue("student@example.test");
  expect(screen.getByLabelText("계정 이메일")).toHaveAttribute("readonly");
  expect(screen.getByLabelText("이름")).toHaveValue("김학생");
  expect(screen.getByText(/교사 전체 집계 통계에서만 제외/)).toBeInTheDocument();
  expect(screen.getByText(/로그인과 QR 출결은 계속 이용/)).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText("이름"), { target: { value: "   " } });
  fireEvent.click(screen.getByRole("button", { name: "학생 정보 저장" }));
  expect(await screen.findByText("이름을 입력해 주세요.")).toBeInTheDocument();
  expect(client.api.patch).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText("이름"), { target: { value: "  수정   학생 " } });
  fireEvent.change(screen.getByLabelText("연락처"), { target: { value: "010-2222-3333" } });
  fireEvent.change(screen.getByLabelText("보호자 연락처"), { target: { value: "010 4444 5555" } });
  fireEvent.click(screen.getByLabelText("통계 제외"));
  fireEvent.click(screen.getByRole("button", { name: "학생 정보 저장" }));

  await vi.waitFor(() => expect(client.api.patch).toHaveBeenCalledWith(
    "/api/teacher/students/00000000-0000-4000-8000-000000000401",
    {
      name: "수정 학생",
      birth_date: "2012-04-03",
      phone: "01022223333",
      guardian_phone: "01044445555",
      include_in_statistics: false,
    },
  ));
  expect(await screen.findAllByText("수정 학생")).toHaveLength(2);
  expect(screen.getByRole("status")).toHaveTextContent("학생 정보를 수정했습니다.");
});

it("opens a named modal Sheet and returns focus to the exact student edit opener on Escape", async () => {
  client.api.get.mockResolvedValue(page());
  render(<TeacherStudentsPage />);
  await screen.findAllByText("김학생");
  const opener = screen.getAllByRole("button", { name: "김학생 수정" })[0];
  opener.focus();

  fireEvent.click(opener);

  const sheet = await screen.findByRole("dialog", { name: "김학생 학생 정보 수정" });
  expect(sheet).toHaveAttribute("aria-modal", "true");
  expect(within(sheet).getByLabelText("이름")).toHaveFocus();

  fireEvent.keyDown(document, { key: "Escape" });
  await vi.waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  await vi.waitFor(() => expect(opener).toHaveFocus());
});

it("keeps both statistics choices at least 44px high", async () => {
  client.api.get.mockResolvedValue(page());
  render(<TeacherStudentsPage />);
  await screen.findAllByText("김학생");
  fireEvent.click(screen.getAllByRole("button", { name: "김학생 수정" })[0]);

  for (const name of ["통계 포함", "통계 제외"]) {
    const option = screen.getByLabelText(name);
    expect(option.closest("label")).toHaveClass("min-h-11");
  }
});

it("associates each student field error with its uniquely identified input", async () => {
  client.api.get.mockResolvedValue(page());
  render(<TeacherStudentsPage />);
  await screen.findAllByText("김학생");
  fireEvent.click(screen.getAllByRole("button", { name: "김학생 수정" })[0]);

  const nameInput = screen.getByLabelText("이름");
  fireEvent.change(nameInput, { target: { value: "   " } });
  fireEvent.click(screen.getByRole("button", { name: "학생 정보 저장" }));

  const error = await screen.findByText("이름을 입력해 주세요.");
  expect(nameInput).toHaveAttribute("aria-describedby", error.id);
  expect(error.id).not.toBe("");
  const ids = [...document.querySelectorAll<HTMLElement>("[id]")].map((element) => element.id);
  expect(new Set(ids).size).toBe(ids.length);
});

it("preserves editor and rows on failure and prevents duplicate saves or competing edits", async () => {
  let rejectSave: (error: Error) => void = () => undefined;
  client.api.get.mockResolvedValue(page([
    student(),
    student({ user_id: "00000000-0000-4000-8000-000000000402", name: "이학생" }),
  ]));
  client.api.patch.mockImplementation(() => new Promise((_, reject) => { rejectSave = reject; }));
  render(<TeacherStudentsPage />);
  await screen.findAllByText("김학생");
  fireEvent.click(screen.getAllByRole("button", { name: "김학생 수정" })[0]);
  fireEvent.change(screen.getByLabelText("이름"), { target: { value: "실패 보존 이름" } });
  const saveButton = screen.getByRole("button", { name: "학생 정보 저장" });
  fireEvent.click(saveButton);
  fireEvent.click(saveButton);
  expect(client.api.patch).toHaveBeenCalledTimes(1);
  expect(screen.getAllByRole("button", { name: "이학생 수정", hidden: true })[0]).toBeDisabled();
  fireEvent.click(screen.getAllByRole("button", { name: "이학생 수정", hidden: true })[0]);
  expect(screen.getByLabelText("이름")).toHaveValue("실패 보존 이름");

  await act(async () => {
    rejectSave(new client.ApiClientError("REQUEST_FAILED", "수정하지 못했습니다."));
    await Promise.resolve();
  });
  expect(await screen.findByRole("alert")).toHaveTextContent("수정하지 못했습니다.");
  expect(screen.getByLabelText("이름")).toHaveValue("실패 보존 이름");
  expect(screen.getAllByText("김학생")).toHaveLength(2);
});

it("refreshes the filtered cursor page so an excluded student disappears after a successful toggle", async () => {
  navigation.search = "statistics=included&cursor=current-cursor";
  client.api.get
    .mockResolvedValueOnce(page())
    .mockResolvedValueOnce(page([]));
  client.api.patch.mockResolvedValue(student({ include_in_statistics: false }));
  render(<TeacherStudentsPage />);
  await screen.findAllByText("김학생");
  fireEvent.click(screen.getAllByRole("button", { name: "김학생 수정" })[0]);
  fireEvent.click(screen.getByLabelText("통계 제외"));
  fireEvent.click(screen.getByRole("button", { name: "학생 정보 저장" }));

  expect(await screen.findByText("조건에 맞는 학생이 없습니다.")).toBeInTheDocument();
  expect(client.api.get).toHaveBeenLastCalledWith(
    "/api/teacher/students?statistics=included&cursor=current-cursor&page_size=50",
  );
  expect(screen.queryByText("김학생")).not.toBeInTheDocument();
});
