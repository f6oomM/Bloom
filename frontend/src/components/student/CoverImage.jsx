import { useState } from "react";
import { imageSrc } from "../../services/api";

// One calm colour pair and one simple icon for each opportunity type.
const STYLES = {
  hackathon: { from: "#4b3a8f", to: "#8b6fd1", label: "Hackathon", icon: "M8 9l-4 3 4 3M16 9l4 3-4 3M13.5 6l-3 12" },
  internship: { from: "#3c385e", to: "#7a70b5", label: "Internship", icon: "M4 8h16v10H4zM9 8V6h6v2" },
  coop: { from: "#5b3f86", to: "#b07fb8", label: "Co-op", icon: "M4 8h16v10H4zM9 8V6h6v2M4 13h16" },
  volunteer: { from: "#8a4a74", to: "#d48aa6", label: "Volunteering", icon: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" },
  workshop: { from: "#46508f", to: "#8d9ae0", label: "Workshop", icon: "M4 18l6-6 3 3 7-7M15 8h5v5" },
  seminar: { from: "#4a3b78", to: "#9d85c9", label: "Seminar", icon: "M12 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM6 20c0-3.5 2.7-6 6-6s6 2.5 6 6" },
};

// Shows the uploaded cover, or a coloured default when there is none.
export default function CoverImage({ src, type, className = "h-32" }) {
  const [failed, setFailed] = useState(false);
  const style = STYLES[type] || STYLES.workshop;

  if (src && !failed) {
    return (
      <img
        src={imageSrc(src)}
        alt=""
        onError={() => setFailed(true)}
        className={`w-full rounded-md object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`relative flex w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-md text-white ${className}`}
      style={{ background: `linear-gradient(135deg, ${style.from}, ${style.to})` }}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-10 w-10 opacity-90"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={style.icon} />
      </svg>
      <span className="text-xs font-medium tracking-wide opacity-90">{style.label}</span>
      <span className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
      <span className="pointer-events-none absolute -bottom-8 -left-8 h-28 w-28 rounded-full bg-white/10" />
    </div>
  );
}
