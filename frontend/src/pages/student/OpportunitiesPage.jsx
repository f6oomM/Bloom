import { useEffect, useState } from "react";
import { apiRequest } from "../../services/api";
import CoverImage from "../../components/student/CoverImage";

const OPPORTUNITY_TYPES = [
  { value: "hackathon", label: "Hackathon" },
  { value: "internship", label: "Internship" },
  { value: "coop", label: "Co-op" },
  { value: "volunteer", label: "Volunteering" },
  { value: "workshop", label: "Workshop" },
  { value: "seminar", label: "Seminar" },
];

const CITIES = [
  "Riyadh",
  "Makkah",
  "Madinah",
  "Buraydah",
  "Dammam",
  "Abha",
  "Tabuk",
  "Hail",
  "Arar",
  "Jazan",
  "Najran",
  "Al Baha",
  "Sakaka",
];

const INTERESTS = [
  "Artificial Intelligence",
  "Web Development",
  "Mobile Apps",
  "Cybersecurity",
  "Data Science",
  "Cloud Computing",
  "Game Development",
  "Robotics",
  "Entrepreneurship",
  "Design",
  "Healthcare Technology",
  "Education",
  "Sustainability",
  "Community Service",
  "Finance Technology",
  "Internet of Things",
];

// Fallback demo list matching wireframe & seed.sql when backend is offline
const DEMO_OPPORTUNITIES = [
  {
    id: 1,
    title: "Riyadh Innovation Hackathon",
    city: "Riyadh",
    start_date: "2026-12-10T09:00:00",
    type: "hackathon",
    description:
      "Teams of students build a working prototype in 48 hours and present it to a panel of mentors. Open to all majors.",
    organization_name: "Najd Innovation Hub",
    interests: ["Artificial Intelligence", "Web Development"],
  },
  {
    id: 10,
    title: "Software Internship in Dammam",
    city: "Dammam",
    start_date: "2027-01-14T09:00:00",
    type: "internship",
    description:
      "A paid summer internship where students work with a small engineering team on real projects and receive mentoring.",
    organization_name: "Gulf Coast Tech Academy",
    interests: ["Web Development", "Cloud Computing"],
  },
  {
    id: 4,
    title: "Web Development Workshop in Makkah",
    city: "Makkah",
    start_date: "2026-12-15T09:00:00",
    type: "workshop",
    description:
      "A hands-on one-day workshop that introduces HTML, CSS and JavaScript. No experience is required.",
    organization_name: "Haramain Volunteers Network",
    interests: ["Web Development", "Design"],
  },
  {
    id: 11,
    title: "Community Volunteering Day in Abha",
    city: "Abha",
    start_date: "2026-12-20T09:00:00",
    type: "volunteer",
    description:
      "Students volunteer with local charities to support community events, with a certificate of participation.",
    organization_name: "Aseer Youth Initiative",
    interests: ["Community Service"],
  },
  {
    id: 5,
    title: "Careers in Technology Seminar",
    city: "Madinah",
    start_date: "2026-12-25T09:00:00",
    type: "seminar",
    description:
      "A talk and Q&A with industry professionals about careers in AI, software and cybersecurity.",
    organization_name: "Taiba Learning Center",
    interests: ["Artificial Intelligence", "Cybersecurity"],
  },
  {
    id: 15,
    title: "Co-op Training Program in Hail",
    city: "Hail",
    start_date: "2027-02-03T09:00:00",
    type: "coop",
    description:
      "A cooperative training program that combines study with supervised work experience in a technology team.",
    organization_name: "Hail Entrepreneurs Club",
    interests: ["Data Science", "Entrepreneurship"],
  },
];

function formatTypeLabel(type) {
  const found = OPPORTUNITY_TYPES.find((t) => t.value === type);
  return found ? found.label : type;
}

function formatCardDate(dateString) {
  if (!dateString) return "TBA";
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function OpportunitiesPage({ onSelectOpportunity }) {
  const [opportunities, setOpportunities] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filter states
  const [search, setSearch] = useState("");
  const [selectedTypes, setSelectedTypes] = useState([]);
  const [selectedCity, setSelectedCity] = useState("");
  const [selectedInterest, setSelectedInterest] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const pageSize = 6;

  const fetchOpportunities = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (selectedCity) params.set("city", selectedCity);
      if (selectedInterest) params.set("interest", selectedInterest);
      // Backend supports single `type` query parameter; if 1 is selected, pass it to API
      if (selectedTypes.length === 1) params.set("type", selectedTypes[0]);

      const queryString = params.toString();
      const data = await apiRequest(
        `/opportunities/${queryString ? `?${queryString}` : ""}`
      );

      // Client-side filter if multiple checkboxes are ticked
      const filtered =
        selectedTypes.length > 1
          ? data.filter((item) => selectedTypes.includes(item.type))
          : data;

      setOpportunities(filtered);
      setCurrentPage(1);
    } catch {
      // Fallback to demo data filtered locally when backend is offline
      const filtered = DEMO_OPPORTUNITIES.filter((item) => {
        const matchesCity = !selectedCity || item.city === selectedCity;
        const matchesType =
          selectedTypes.length === 0 || selectedTypes.includes(item.type);
        const matchesInterest =
          !selectedInterest ||
          (item.interests && item.interests.includes(selectedInterest));
        const keyword = search.trim().toLowerCase();
        const matchesSearch = !keyword || [item.title, item.description].some(
          (value) => String(value || "").toLowerCase().includes(keyword)
        );
        return matchesCity && matchesType && matchesInterest && matchesSearch;
      });
      setOpportunities(filtered);
      setCurrentPage(1);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOpportunities();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleType = (typeValue) => {
    setSelectedTypes((prev) =>
      prev.includes(typeValue)
        ? prev.filter((t) => t !== typeValue)
        : [...prev, typeValue]
    );
  };

  const totalPages = Math.max(1, Math.ceil(opportunities.length / pageSize));
  const paginatedItems = opportunities.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <h1 className="text-2xl font-bold text-slate-900">Opportunities</h1>
      <p className="mt-1 text-sm text-slate-500">
        Browse hackathons, internships, co-ops, volunteering, workshops and seminars
      </p>

      {/* Main Content: Left Filter Sidebar + Right 3-Column Card Grid */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Filters Sidebar */}
        <aside className="lg:col-span-3 rounded-xl border border-slate-300 bg-white p-5 self-start">
          <h2 className="text-base font-bold text-slate-900">Filters</h2>

          <div className="mt-4">
            <label htmlFor="opportunity-search" className="block text-xs font-semibold text-slate-800 mb-1.5">
              Search
            </label>
            <input
              id="opportunity-search"
              type="search"
              value={search}
              maxLength={100}
              placeholder="Search opportunities"
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") fetchOpportunities();
              }}
              className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-slate-700 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-800">Type</p>
            <div className="mt-2.5 space-y-2">
              {OPPORTUNITY_TYPES.map((t) => (
                <label
                  key={t.value}
                  className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedTypes.includes(t.value)}
                    onChange={() => toggleType(t.value)}
                    className="h-4 w-4 rounded border-slate-400 text-slate-900 focus:ring-0"
                  />
                  <span>{t.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="mt-5">
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              City
            </label>
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-slate-700 focus:bg-white focus:outline-none"
            >
              <option value="">All cities</option>
              {CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-4">
            <label className="block text-xs font-semibold text-slate-800 mb-1.5">
              Interest
            </label>
            <select
              value={selectedInterest}
              onChange={(e) => setSelectedInterest(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-slate-700 focus:bg-white focus:outline-none"
            >
              <option value="">All interests</option>
              {INTERESTS.map((interest) => (
                <option key={interest} value={interest}>
                  {interest}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={fetchOpportunities}
            className="mt-5 w-full rounded-md border border-slate-700 bg-slate-200 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-300 cursor-pointer"
          >
            Apply filters
          </button>
        </aside>

        {/* Opportunity Cards Grid */}
        <section className="lg:col-span-9">
          {loading ? (
            <div className="rounded-xl border border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              Loading opportunities...
            </div>
          ) : paginatedItems.length === 0 ? (
            <div className="rounded-xl border border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              No opportunities match your filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {paginatedItems.map((opp) => (
                <article
                  key={opp.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-300 bg-white p-4"
                >
                  <div>
                    {/* Cover Image Placeholder matching wireframe */}
                    <CoverImage src={opp.image_url} type={opp.type} className="h-32" />

                    <h3 className="mt-3.5 text-sm font-bold text-slate-900 line-clamp-1">
                      {opp.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {opp.is_online ? "Online" : opp.city || "Saudi Arabia"} ·{" "}
                      {formatCardDate(opp.start_date)}
                    </p>

                    <div className="mt-2.5">
                      <span className="inline-block rounded-full border border-slate-400 px-2.5 py-0.5 text-xs text-slate-700">
                        {formatTypeLabel(opp.type)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => onSelectOpportunity(opp)}
                      className="rounded-md border border-slate-700 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 cursor-pointer"
                    >
                      View details
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Pagination Bar */}
          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-2 text-xs font-medium text-slate-700">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-2 py-1 disabled:opacity-40 cursor-pointer"
              >
                ‹
              </button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                (page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    className={`rounded px-2.5 py-1 cursor-pointer ${
                      currentPage === page
                        ? "bg-slate-900 font-bold text-white"
                        : "hover:bg-slate-200"
                    }`}
                  >
                    {page}
                  </button>
                )
              )}
              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                className="px-2 py-1 disabled:opacity-40 cursor-pointer"
              >
                ›
              </button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}