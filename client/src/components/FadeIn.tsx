import { memo, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

type FadeInTag =
  | "div"
  | "section"
  | "article"
  | "header"
  | "footer"
  | "aside"
  | "nav"
  | "main"
  | "ul"
  | "ol"
  | "li";

interface FadeInProps {
  as?: FadeInTag;
  className?: string;
  delay?: number;
  children: ReactNode;
}

function FadeIn({ as = "div", className, delay = 0, children }: FadeInProps) {
  const reduce = useReducedMotion();

  const MotionTag = motion[as];

  return (
    <MotionTag
      className={className}
      // Essential content must already be visible in server-rendered HTML.
      initial={false}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2, margin: "0px 0px -60px 0px" }}
      transition={{ duration: reduce ? 0 : 0.45, ease: "easeOut", delay: reduce ? 0 : delay }}
    >
      {children}
    </MotionTag>
  );
}

export default memo(FadeIn);
