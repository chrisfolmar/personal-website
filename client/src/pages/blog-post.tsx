import { useEffect, useState } from "react";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Calendar, Clock, Share2, Link2, Check, Archive, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { SiX, SiFacebook } from "react-icons/si";
import { FaLinkedin } from "react-icons/fa";
import { blogPosts } from "@/lib/data";
import { relatedCaseStudiesForPost, relatedPostsForPost } from "@/lib/relations";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import ResponsiveImage, { type ResponsiveImageSource } from "@/components/ResponsiveImage";
import CaseStudyCard from "@/components/CaseStudyCard";
import DOMPurify from "isomorphic-dompurify";
import { useToast } from "@/hooks/use-toast";
import FadeIn from "@/components/FadeIn";
import SectionHeader from "@/components/SectionHeader";
import WritingCard from "@/components/WritingCard";
import {
  WRITING_METADATA,
  blogPostFallback,
  blogPostMetadata,
} from "@/lib/metadata/routes";
import { usePageSeo } from "@/lib/metadata/usePageSeo";
import type { BlogPost as BlogPostData, LocalBlogPost } from "@/types";

// Map of cover-image paths that have AVIF/WebP/JPEG derivatives generated
// by `scripts/optimize-images.mjs`. Extend this when new sources are added.
const COVER_DERIVATIVES: Record<string, { base: string; widths: number[] }> = {
  "/images/blog/ai-web-development.png": {
    base: "/images/blog/ai-web-development",
    widths: [800, 1200],
  },
  "/images/blog/ai-tools-guide.png": {
    base: "/images/blog/ai-tools-guide",
    widths: [800, 1200],
  },
  "/images/blog/wordpress-small-business.png": {
    base: "/images/blog/wordpress-small-business",
    widths: [480, 800, 1024],
  },
  "/images/blog/minimum-cost-approach.png": {
    base: "/images/blog/minimum-cost-approach",
    widths: [480, 800, 1024],
  },
  "/images/blog/healthcare-websites.png": {
    base: "/images/blog/healthcare-websites",
    widths: [480, 800, 1024],
  },
  "/images/blog/perfect-balance.png": {
    base: "/images/blog/perfect-balance",
    widths: [480, 800, 1024],
  },
};

// Images whose important content (title text) sits at the top — use
// object-position:top so the crop never cuts off the headline.
// Portrait and square cover images need this; native-16:9 images do not.
const COVER_OBJECT_POSITION: Record<string, string> = {
  "/images/blog/wordpress-small-business.png": "top",
  "/images/blog/minimum-cost-approach.png": "top",
  "/images/blog/healthcare-websites.png": "top",
  "/images/blog/perfect-balance.png": "top",
};

function isLocalBlogPost(post: BlogPostData): post is LocalBlogPost {
  return typeof post.content === "string";
}

interface CoverImage {
  src: string;
  sources?: ResponsiveImageSource[];
  srcSet?: string;
}

function buildCoverImageSources(coverImage: string): CoverImage {
  const derivatives = COVER_DERIVATIVES[coverImage];
  if (!derivatives) return { src: coverImage };
  const { base, widths } = derivatives;
  const srcSet = (format: string) =>
    widths.map((width) => `${base}-${width}.${format} ${width}w`).join(", ");
  return {
    src: `${base}-${widths[widths.length - 1]}.jpg`,
    sources: [
      { type: "image/avif", srcSet: srcSet("avif") },
      { type: "image/webp", srcSet: srcSet("webp") },
    ],
    srcSet: srcSet("jpg"),
  };
}

export default function BlogPost() {
  const [, setLocation] = useLocation();
  const params = useParams();
  const postId = params?.id ?? null;
  const { toast } = useToast();
  const [linkCopied, setLinkCopied] = useState(false);
  const [hasNativeShare, setHasNativeShare] = useState(false);
  useEffect(() => {
    setHasNativeShare("share" in navigator);
  }, []);

  const post = blogPosts.find((p) => String(p.id) === postId);

  usePageSeo(
    post
      ? blogPostMetadata(post)
      : params?.id
        ? blogPostFallback(params.id)
        : WRITING_METADATA,
  );

  const getShareUrl = () => `https://chrisfolmar.com/blog/${postId}`;

  const handleShare = async (platform: string) => {
    const url = getShareUrl();
    const title = post?.title || "";
    const text = post?.excerpt || "";

    switch (platform) {
      case "twitter":
        window.open(
          `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`,
          "_blank",
          "noopener,noreferrer",
        );
        break;
      case "facebook":
        window.open(
          `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
          "_blank",
          "noopener,noreferrer",
        );
        break;
      case "linkedin":
        window.open(
          `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
          "_blank",
          "noopener,noreferrer",
        );
        break;
      case "copy":
        try {
          await navigator.clipboard.writeText(url);
          setLinkCopied(true);
          toast({
            title: "Link copied",
            description: "The article link has been copied to your clipboard.",
          });
          setTimeout(() => setLinkCopied(false), 2000);
        } catch {
          toast({
            title: "Could not copy link",
            description: url,
            variant: "destructive",
          });
        }
        break;
      case "native":
        if ("share" in navigator) {
          try {
            await navigator.share({ title, text, url });
          } catch {}
        }
        break;
    }
  };

  useEffect(() => {
    if (!postId || !post) {
      setLocation("/not-found");
      return;
    }
    // Direct requests are permanently redirected by the server. Keep this
    // for in-app SPA navigation, which does not make a document request.
    if (post.externalUrl) {
      window.location.replace(post.externalUrl);
      return;
    }
    window.scrollTo(0, 0);
  }, [postId, post, setLocation]);

  if (!post) {
    return (
      <div className="pt-28 md:pt-32 pb-20 min-h-screen flex items-center justify-center">
        <div className="animate-pulse text-center">
          <div className="h-8 w-48 bg-muted rounded mx-auto mb-4" />
          <div className="h-4 w-32 bg-muted rounded mx-auto" />
        </div>
      </div>
    );
  }

  if (!isLocalBlogPost(post)) {
    return (
      <div className="pt-28 md:pt-32 pb-20 min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Opening the original article…</p>
      </div>
    );
  }

  const relatedPosts = relatedPostsForPost(post, 3);
  const relatedStudies = relatedCaseStudiesForPost(post, 2);
  const coverImage = buildCoverImageSources(post.coverImage);
  const coverObjectPosition = COVER_OBJECT_POSITION[post.coverImage];

  const supersedingPost = post.supersededBy
    ? blogPosts.find((p) => p.id === post.supersededBy)
    : undefined;

  const sanitizedContent = DOMPurify.sanitize(post.content, {
    ALLOWED_TAGS: [
      "h1", "h2", "h3", "h4", "h5", "h6", "p", "ul", "ol", "li", "a",
      "strong", "em", "br", "blockquote", "code", "pre", "span", "div", "img",
    ],
    ALLOWED_ATTR: ["href", "target", "rel", "class", "src", "alt", "width", "height"],
  });

  return (
    <article className="pt-28 md:pt-32 pb-20 md:pb-28">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <Button
          variant="ghost"
          onClick={() => setLocation("/writing")}
          className="mb-8 flex items-center"
        >
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to writing
        </Button>

        <SectionHeader headingLevel={1} eyebrow={post.category} title={post.title}>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-4 w-4" />
              {formatDate(post.date)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-4 w-4" />
              {post.readTime}
            </span>
            {hasNativeShare ? (
              <Button
                variant="ghost"
                size="sm"
                className="ml-auto rounded-full p-2 h-auto"
                onClick={() => handleShare("native")}
                aria-label="Share this article"
              >
                <Share2 className="h-4 w-4" />
              </Button>
            ) : null}
          </div>
        </SectionHeader>

        <div className="max-w-3xl">
          {post.hidden ? (
            <FadeIn className="mb-8">
              <div
                role="note"
                aria-label="Archived post notice"
                className="rounded-md border border-amber-300/60 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-950/30 p-5 md:p-6"
                data-testid="archive-banner"
              >
                <div className="flex items-start gap-3">
                  <Archive className="h-5 w-5 mt-0.5 text-amber-700 dark:text-amber-300 shrink-0" />
                  <div className="flex-1">
                    <p className="font-semibold text-amber-900 dark:text-amber-100">
                      This is an older take
                    </p>
                    {post.archiveNote ? (
                      <p className="mt-1 text-sm text-amber-900/80 dark:text-amber-100/80">
                        {post.archiveNote}
                      </p>
                    ) : (
                      <p className="mt-1 text-sm text-amber-900/80 dark:text-amber-100/80">
                        This post has been archived and may no longer reflect my current thinking.
                      </p>
                    )}
                    {supersedingPost ? (
                      <Link
                        href={`/blog/${supersedingPost.id}`}
                        className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-amber-900 dark:text-amber-100 underline underline-offset-4 hover:no-underline"
                        data-testid="link-superseded-by"
                      >
                        Read the updated take
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    ) : null}
                  </div>
                </div>
              </div>
            </FadeIn>
          ) : null}

          <FadeIn className="mb-10">
            <ResponsiveImage
              src={coverImage.src}
              sources={coverImage.sources}
              srcSet={coverImage.srcSet}
              sizes="(min-width: 768px) 768px, 100vw"
              alt={post.title}
              width={1200}
              height={675}
              containerClassName="rounded-md overflow-hidden border border-border"
              containerStyle={{
                minHeight: "240px",
                maxHeight: "440px",
                width: "100%",
              }}
              objectFit="cover"
              style={coverObjectPosition ? { objectPosition: coverObjectPosition } : undefined}
              aspectRatio="16/9"
              loading="eager"
              fetchPriority="high"
            />
          </FadeIn>

          <FadeIn delay={0.05}>
            <div
              className="prose prose-lg dark:prose-invert max-w-none prose-headings:font-display prose-a:text-primary"
              dangerouslySetInnerHTML={{ __html: sanitizedContent }}
            />
          </FadeIn>

          <FadeIn as="section" className="mt-14 pt-8 border-t border-border">
            <SectionHeader size="sub" eyebrow="Share this article" />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                className="rounded-md flex items-center gap-2"
                onClick={() => handleShare("twitter")}
                aria-label="Share on Twitter"
              >
                <SiX className="h-4 w-4" />
                Twitter
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-md flex items-center gap-2"
                onClick={() => handleShare("facebook")}
                aria-label="Share on Facebook"
              >
                <SiFacebook className="h-4 w-4" />
                Facebook
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-md flex items-center gap-2"
                onClick={() => handleShare("linkedin")}
                aria-label="Share on LinkedIn"
              >
                <FaLinkedin className="h-4 w-4" />
                LinkedIn
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="rounded-md flex items-center gap-2"
                onClick={() => handleShare("copy")}
                aria-label="Copy link"
              >
                {linkCopied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
                {linkCopied ? "Copied" : "Copy link"}
              </Button>
            </div>
          </FadeIn>
        </div>

        <FadeIn as="section" className="mt-16 pt-10 border-t border-border">
          <SectionHeader size="sub" eyebrow="Related writing" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 md:gap-6">
            {relatedPosts.map((rp, i) => (
              <WritingCard
                key={rp.id}
                id={rp.id}
                title={rp.title}
                excerpt={rp.excerpt}
                date={rp.date}
                readTime={rp.readTime}
                category={rp.category}
                delay={i * 0.05}
                trackLocation="related_rail"
              />
            ))}
          </div>
        </FadeIn>

        {relatedStudies.length > 0 ? (
          <FadeIn as="section" className="mt-16 pt-10 border-t border-border">
            <SectionHeader size="sub" eyebrow="Related case studies" />
            <div
              className="grid grid-cols-1 md:grid-cols-2 gap-5 md:gap-6"
              data-testid="related-case-studies"
            >
              {relatedStudies.map((study, i) => (
                <CaseStudyCard
                  key={study.slug}
                  slug={study.slug}
                  title={study.title}
                  summary={study.summary}
                  impact={study.impact}
                  delay={i * 0.05}
                  trackLocation="related_rail"
                />
              ))}
            </div>
          </FadeIn>
        ) : null}
      </div>
    </article>
  );
}
