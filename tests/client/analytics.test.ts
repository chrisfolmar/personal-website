import { afterEach, describe, expect, it, vi } from "vitest";
import {
  installClickTracking,
  readTrackedClick,
  socialNetwork,
  trackEvent,
} from "../../client/src/lib/analytics";

afterEach(() => {
  delete window.umami;
  delete window.gtag;
  document.body.innerHTML = "";
});

describe("trackEvent", () => {
  it("is a silent no-op when no tracker is loaded", () => {
    expect(() => trackEvent("contact_cta_clicked", { location: "hero" })).not.toThrow();
  });

  it("forwards the event and flat properties to Replit Analytics", () => {
    const track = vi.fn();
    window.umami = { track };
    trackEvent("theme_toggled", { mode: "dark" });
    expect(track).toHaveBeenCalledWith("theme_toggled", { mode: "dark" });
  });

  it("never throws when the tracker itself throws", () => {
    window.umami = {
      track: () => {
        throw new Error("blocked");
      },
    };
    expect(() => trackEvent("email_link_clicked")).not.toThrow();
  });

  it("does not send to GA in dev builds", () => {
    const gtag = vi.fn();
    window.gtag = gtag;
    trackEvent("email_link_clicked");
    expect(gtag).not.toHaveBeenCalled();
  });
});

describe("declarative click tracking", () => {
  it("reads the event name and data-track-* properties", () => {
    const a = document.createElement("a");
    a.setAttribute("data-track", "external_article_opened");
    a.setAttribute("data-track-article-id", "6");
    a.setAttribute("data-track-location", "writing_list");
    a.setAttribute("data-testid", "ignored");
    expect(readTrackedClick(a)).toEqual({
      name: "external_article_opened",
      data: { article_id: "6", location: "writing_list" },
    });
  });

  it("returns null for untracked elements", () => {
    expect(readTrackedClick(document.createElement("a"))).toBeNull();
  });

  it("tracks clicks on nested children of a tagged link", () => {
    const track = vi.fn();
    window.umami = { track };
    installClickTracking();
    document.body.innerHTML =
      '<a href="#" data-track="contact_cta_clicked" data-track-location="hero"><span id="inner">Hi</span></a>';
    document.getElementById("inner")!.click();
    expect(track).toHaveBeenCalledWith("contact_cta_clicked", { location: "hero" });
  });
});

describe("socialNetwork", () => {
  it("normalises profile names to snake_case labels", () => {
    expect(socialNetwork("LinkedIn")).toBe("linkedin");
    expect(socialNetwork("X / Twitter")).toBe("x_twitter");
  });
});
