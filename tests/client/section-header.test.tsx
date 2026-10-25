import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SectionHeader from "../../client/src/components/SectionHeader";

vi.mock("../../client/src/components/FadeIn", () => ({
  default: ({ children }: { children: React.ReactNode }) => <header>{children}</header>,
}));

afterEach(cleanup);

describe("SectionHeader heading semantics", () => {
  it("defaults to H2 even at page size", () => {
    render(<SectionHeader title="Section" />);
    expect(screen.getByRole("heading", { level: 2, name: "Section" })).toHaveClass("text-h1");
  });

  it.each([false, true])("supports an explicit H1 with icon=%s without changing styling", (withIcon) => {
    render(<SectionHeader headingLevel={1} title="Page title" icon={withIcon ? <span>Icon</span> : undefined} />);
    expect(screen.getByRole("heading", { level: 1, name: "Page title" })).toHaveClass("text-h1");
  });

  it("supports nested headings independently of visual size", () => {
    render(<SectionHeader headingLevel={3} size="sub" title="Nested section" />);
    expect(screen.getByRole("heading", { level: 3, name: "Nested section" })).toHaveClass("text-h3");
  });

  it("does not create an empty heading for an eyebrow-only header", () => {
    render(<SectionHeader eyebrow="Related writing" />);
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });
});
