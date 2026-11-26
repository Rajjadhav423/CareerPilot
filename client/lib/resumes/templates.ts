import type { DocDocument } from "@/lib/api/docs";
import type { UserField } from "@/lib/api/fields";
import { placeholderOf } from "@/lib/api/fields";

import type { EditableEntry, EditableGroup, EditableResume, EditableSection } from "./editor";

/*
 * Ready-made resumes to start from, modelled on popular open-source LaTeX resumes. A template is example content in
 * the form's format; its look is the backend preset with the same id (docengine/presets/<id>.json), so resumes,
 * documents and the MCP assistant all share it.
 * The name is always "Your Name" to replace; the user's saved details ({{email}}, {{github}} …) go in where they
 * have them, and the rest is example text. Fixed ids keep server and browser renders equal.
 */

export type Owner = { fields: UserField[] };

export type ResumeTemplate = {
  /** The backend preset (templateId) that gives it its look */
  id: string;
  name: string;
  description: string;
  /** Where the design comes from */
  credit: { label: string; url: string };
  /** For the gallery card: the section titles and the accent colour */
  sections: string[];
  accent: string;
  build: (owner: Owner) => EditableResume;
};

const entry = (id: string, values: Partial<EditableEntry>): EditableEntry => ({
  id, title: "", subtitle: "", location: "", startDate: "", endDate: "", current: false, url: "",
  description: "", bullets: [], visible: true, ...values,
});

const section = (id: string, type: EditableSection["type"], title: string, values: Partial<EditableSection>): EditableSection => ({
  id, type, title, visible: true, entries: [], content: "", items: [], groups: [], ...values,
});

const groups = (id: string, list: [string, string[]][]): EditableGroup[] =>
  list.map(([name, keywords], i) => ({ id: `${id}-g${i + 1}`, name, keywords, visible: true }));

const items = (id: string, list: string[]) => list.map((text, i) => ({ id: `${id}-i${i + 1}`, text, visible: true }));

/** The saved detail when the user has it, otherwise the example */
function details(fields: UserField[]) {
  const saved = new Set(fields.filter((field) => field.value.trim()).map((field) => field.key));
  return (key: string, example: string) => (saved.has(key) ? placeholderOf(key) : example);
}


/** Jake's Resume: the "standard" preset. */
const jakes: ResumeTemplate = {
  id: "standard",
  name: "Jake's Resume",
  description: "The most-used ATS-friendly resume on Overleaf. Serif, single column, ruled section titles, dates on the right.",
  credit: { label: "Jake Gutierrez, MIT licence", url: "https://github.com/jakegut/resume" },
  sections: ["Education", "Experience", "Projects", "Technical Skills"],
  accent: "#1f2328",
  build: (owner) => {
    const detail = details(owner.fields);
    return {
      basics: {
        fullName: "Your Name", headline: "", location: "",
        email: detail("email", "you@example.com"), phone: detail("phone", "+91 98765 43210"),
        links: [
          { label: "LinkedIn", url: detail("linkedin", "https://linkedin.com/in/your-name") },
          { label: "GitHub", url: detail("github", "https://github.com/your-username") },
        ],
      },
      sections: [
        section("education", "entries", "Education", {
          entries: [entry("education-e1", {
            title: "Bachelor of Engineering in Computer Science", subtitle: "Your University", location: "City, Country",
            startDate: "Aug 2019", endDate: "May 2023",
          })],
        }),
        section("experience", "entries", "Experience", {
          entries: [
            entry("experience-e1", {
              title: "Software Engineer", subtitle: "Company Name", location: "City, Country", startDate: "Jun 2023", current: true,
              bullets: [
                "Built and maintained **REST APIs** used by 50,000+ users, with *measurable* results where you have them",
                "Cut page load time by **40%** by adding caching and removing slow database queries",
                "Start each bullet with a strong verb; keep it to one or two lines",
              ],
            }),
            entry("experience-e2", {
              title: "Software Engineering Intern", subtitle: "Another Company", location: "Remote",
              startDate: "Jan 2023", endDate: "May 2023",
              bullets: [
                "Developed an internal dashboard with **React** and **TypeScript** for the support team",
                "Wrote unit and integration tests that raised coverage from 45% to 80%",
              ],
            }),
          ],
        }),
        section("projects", "entries", "Projects", {
          entries: [
            entry("projects-e1", {
              title: "Project Name", subtitle: "React, Node.js, PostgreSQL", startDate: "Jan 2024", endDate: "Mar 2024",
              url: detail("github", "https://github.com/your-username"),
              bullets: ["What the project does and who uses it, in one line", "The hardest technical problem you solved and how"],
            }),
            entry("projects-e2", {
              title: "Another Project", subtitle: "Python, FastAPI, Docker", startDate: "Sep 2023", endDate: "Nov 2023",
              bullets: ["Delete any section or entry you don't need, or add more from Add section"],
            }),
          ],
        }),
        section("skills", "skills", "Technical Skills", {
          groups: groups("skills", [
            ["Languages", ["Java", "Python", "TypeScript", "SQL"]],
            ["Frameworks", ["React", "Node.js", "Spring Boot"]],
            ["Developer Tools", ["Git", "Docker", "AWS", "VS Code"]],
            ["Libraries", ["pandas", "NumPy"]],
          ]),
        }),
      ],
      layout: { marginTop: 15, marginRight: 16, marginBottom: 15, marginLeft: 16 },
    };
  },
};

/** Abey George's student resume: green headings over a blue rule, coursework, internship, certifications. */
const fresher: ResumeTemplate = {
  id: "fresher",
  name: "Student & Fresher",
  description: "For students and new graduates: education first, coursework, projects, internship, extracurriculars and certifications. Green headings over a blue rule.",
  credit: { label: "Abey George, based on sb2nov/resume, MIT licence", url: "https://github.com/sb2nov/resume" },
  sections: ["Education", "Coursework / Skills", "Projects", "Internship", "Technical Skills", "Extracurricular", "Certifications"],
  accent: "#0f4539",
  build: (owner) => {
    const detail = details(owner.fields);
    return {
      basics: {
        fullName: "Your Name", headline: detail("location", "City, State"), location: "",
        email: detail("email", "yourname@gmail.com"), phone: detail("phone", "+91 99999 99999"),
        links: [
          { label: "LinkedIn", url: detail("linkedin", "https://linkedin.com/in/yourid") },
          { label: "GitHub", url: detail("github", "https://github.com/yourid") },
          { label: "HackerRank", url: detail("hackerrank", "https://www.hackerrank.com/yourid") },
          { label: "Codeforces", url: detail("codeforces", "https://codeforces.com/profile/yourid") },
        ],
      },
      sections: [
        section("education", "entries", "Education", {
          entries: [
            entry("education-e1", {
              title: "College Name", subtitle: "Degree Name · CGPA: xx", location: "City, Country",
              startDate: "Aug 2021", endDate: "May 2025",
            }),
            entry("education-e2", {
              title: "School or Junior College Name", subtitle: "Exam Name · Course Name · Percentage: xx%", location: "City, Country",
              startDate: "Jun 2019", endDate: "Mar 2021",
            }),
          ],
        }),
        section("coursework", "skills", "Coursework / Skills", {
          groups: groups("coursework", [
            ["Coursework", [
              "Data Structures & Algorithms", "Operating Systems", "Network Security", "Database Management Systems (DBMS)",
              "Artificial Intelligence", "Object-Oriented Programming", "Web Development", "Android Development",
            ]],
          ]),
        }),
        section("projects", "entries", "Projects", {
          entries: [
            entry("projects-e1", {
              title: "Project Name", subtitle: "Technology Stack Used", endDate: "Mar 2025",
              url: detail("github", "https://github.com/yourid"),
              bullets: ["About the project and the **key points to highlight**", "[Live site here](https://example.com)"],
            }),
            entry("projects-e2", {
              title: "Project Name", subtitle: "Technology Stack Used", endDate: "Nov 2024",
              bullets: ["About the project and the **key points to highlight**", "[Download](https://example.com)"],
            }),
            entry("projects-e3", {
              title: "Project Name", subtitle: "Technology Stack Used", endDate: "Jun 2024",
              bullets: ["About the project and the **key points to highlight**"],
            }),
          ],
        }),
        section("internship", "entries", "Internship", {
          entries: [entry("internship-e1", {
            title: "Company Name", subtitle: "Role Name", location: "City, Country", startDate: "May 2024", endDate: "Jul 2024",
            url: "https://example.com/certificate",
            bullets: ["About the role **and the responsibilities carried out**"],
          })],
        }),
        section("skills", "skills", "Technical Skills", {
          groups: groups("skills", [
            ["Languages", ["Python", "Java", "C", "C++", "Dart", "JavaScript", "SQL", "NoSQL", "R", "XML", "Go"]],
            ["Developer Tools", ["VS Code", "Android Studio", "DataGrip", "GoLand", "IntelliJ IDEA Ultimate"]],
            ["Technologies/Frameworks", ["Linux", "GitHub", "ReactJS", "Redux", "NextJS", "NodeJS", "ExpressJS", "Git", "MongoDB", "Flutter"]],
          ]),
        }),
        section("extracurricular", "entries", "Extracurricular", {
          entries: [entry("extracurricular-e1", {
            title: "Organization Name", subtitle: "Role", location: "Location", startDate: "Aug 2022", endDate: "May 2024",
            url: "https://example.com/certificate",
            bullets: ["About the role **and the responsibilities carried out**", "Participation certificate: [view](https://example.com/certificate)"],
          })],
        }),
        section("certifications", "list", "Certifications", {
          items: items("certifications", [
            "[ReactJS & Redux – Udemy](https://example.com/certificate) · [Java](https://example.com/certificate) · [Command Line in Linux – Coursera](https://example.com/certificate)",
            "[Python for Data Science – XIE](https://example.com/certificate) · [SQL](https://example.com/certificate) · [Microsoft AI Classroom – Microsoft](https://example.com/certificate)",
            "**5 Stars** in **C++** & **SQL** on [HackerRank](https://example.com/certificate) · [MongoDB Basics](https://example.com/certificate) · [NodeJS with Express & MongoDB – Udemy](https://example.com/certificate)",
          ]),
        }),
      ],
      layout: { marginTop: 12, marginRight: 13, marginBottom: 12, marginLeft: 13 },
    };
  },
};

/** Awesome-CV's look: sans-serif, red section titles, grey organisation line. */
const awesome: ResumeTemplate = {
  id: "awesome",
  name: "Awesome Professional",
  description: "Clean sans-serif with red section titles, a short summary and experience first. Suits experienced engineers.",
  credit: { label: "Inspired by Awesome-CV by posquit0", url: "https://github.com/posquit0/Awesome-CV" },
  sections: ["Summary", "Experience", "Projects", "Skills", "Education"],
  accent: "#c0281a",
  build: (owner) => {
    const detail = details(owner.fields);
    return {
      basics: {
        fullName: "Your Name", headline: "Senior Software Engineer · Backend & Cloud", location: detail("location", "City, Country"),
        email: detail("email", "you@example.com"), phone: detail("phone", "+91 98765 43210"),
        links: [
          { label: "LinkedIn", url: detail("linkedin", "https://linkedin.com/in/your-name") },
          { label: "GitHub", url: detail("github", "https://github.com/your-username") },
          { label: "Portfolio", url: detail("portfolio", "https://your-site.dev") },
        ],
      },
      sections: [
        section("summary", "text", "Summary", {
          content: "Software engineer with **5+ years** building reliable backend systems and APIs. Two or three lines on what you do best and the kind of role you want next.",
        }),
        section("experience", "entries", "Experience", {
          entries: [
            entry("experience-e1", {
              title: "Senior Software Engineer", subtitle: "Company Name", location: "City, Country", startDate: "Apr 2022", current: true,
              bullets: [
                "Led the move of a monolith to services on **Kubernetes**, cutting deploy time from hours to minutes",
                "Designed an event pipeline handling **2M events a day** with Kafka and PostgreSQL",
                "Mentored four engineers and ran the team's design reviews",
              ],
            }),
            entry("experience-e2", {
              title: "Software Engineer", subtitle: "Previous Company", location: "City, Country", startDate: "Jul 2019", endDate: "Mar 2022",
              bullets: [
                "Built payment APIs in **Java** and **Spring Boot** serving 1M+ monthly users",
                "Reduced cloud costs by **30%** by right-sizing services and adding caching",
              ],
            }),
          ],
        }),
        section("projects", "entries", "Projects", {
          entries: [entry("projects-e1", {
            title: "Open-source Project", subtitle: "Go, gRPC, Redis", url: detail("github", "https://github.com/your-username"),
            bullets: ["What it does, who uses it, and a number that shows impact (stars, downloads, users)"],
          })],
        }),
        section("skills", "skills", "Skills", {
          groups: groups("skills", [
            ["Languages", ["Java", "Go", "TypeScript", "SQL"]],
            ["Backend", ["Spring Boot", "Node.js", "gRPC", "Kafka"]],
            ["Cloud & DevOps", ["AWS", "Kubernetes", "Docker", "Terraform"]],
            ["Databases", ["PostgreSQL", "Redis", "MongoDB"]],
          ]),
        }),
        section("education", "entries", "Education", {
          entries: [entry("education-e1", {
            title: "B.Tech in Computer Science", subtitle: "Your University", location: "City, Country", startDate: "2015", endDate: "2019",
          })],
        }),
      ],
      layout: { marginTop: 14, marginRight: 15, marginBottom: 14, marginLeft: 15 },
    };
  },
};

/** RenderCV's classic theme: blue name and section titles, compact and modern. */
const rendercv: ResumeTemplate = {
  id: "blue",
  name: "Modern Blue",
  description: "Sans-serif with a blue name and section titles, in the style of RenderCV's classic theme. Balanced for any role.",
  credit: { label: "Inspired by RenderCV (classic theme), MIT licence", url: "https://github.com/rendercv/rendercv" },
  sections: ["Summary", "Experience", "Education", "Projects", "Skills"],
  accent: "#004f90",
  build: (owner) => {
    const detail = details(owner.fields);
    return {
      basics: {
        fullName: "Your Name", headline: "Full-Stack Developer", location: detail("location", "City, Country"),
        email: detail("email", "you@example.com"), phone: detail("phone", "+91 98765 43210"),
        links: [
          { label: "LinkedIn", url: detail("linkedin", "https://linkedin.com/in/your-name") },
          { label: "GitHub", url: detail("github", "https://github.com/your-username") },
        ],
      },
      sections: [
        section("summary", "text", "Summary", {
          content: "Full-stack developer who ships product features end to end with **React**, **Node.js** and **PostgreSQL**. Replace this with two lines about you.",
        }),
        section("experience", "entries", "Experience", {
          entries: [
            entry("experience-e1", {
              title: "Full-Stack Developer", subtitle: "Company Name", location: "City, Country", startDate: "Jan 2023", current: true,
              bullets: [
                "Shipped a customer dashboard used by **300+ businesses**, from design to production",
                "Added automated tests and CI, cutting production bugs by **50%**",
              ],
            }),
            entry("experience-e2", {
              title: "Junior Developer", subtitle: "Previous Company", location: "City, Country", startDate: "Jun 2021", endDate: "Dec 2022",
              bullets: ["Built REST endpoints and React pages for the booking flow"],
            }),
          ],
        }),
        section("education", "entries", "Education", {
          entries: [entry("education-e1", {
            title: "B.Sc. in Computer Science", subtitle: "Your University", location: "City, Country", startDate: "2018", endDate: "2021",
          })],
        }),
        section("projects", "entries", "Projects", {
          entries: [entry("projects-e1", {
            title: "Side Project", subtitle: "Next.js, Prisma, Tailwind", url: detail("github", "https://github.com/your-username"),
            bullets: ["One line on what it is and one on what you learned or achieved"],
          })],
        }),
        section("skills", "skills", "Skills", {
          groups: groups("skills", [
            ["Frontend", ["React", "Next.js", "TypeScript", "Tailwind CSS"]],
            ["Backend", ["Node.js", "Express", "PostgreSQL", "Prisma"]],
            ["Tools", ["Git", "Docker", "Vercel", "Figma"]],
          ]),
        }),
      ],
      layout: { marginTop: 15, marginRight: 16, marginBottom: 15, marginLeft: 16 },
    };
  },
};

export const RESUME_TEMPLATES: ResumeTemplate[] = [jakes, fresher, awesome, rendercv];

export const findTemplate = (id: string | null) => RESUME_TEMPLATES.find((template) => template.id === id) ?? null;

/** Classes the presets style: switching templates drops a document's own overrides of these, keeping its other classes. */
const PRESET_CLASSES = new Set([
  "body", "a", ".header", ".name", ".headline", ".contact", ".contact-link", ".sep", ".section", ".section-title", ".summary",
  ".entry", ".entry-head", ".entry-main", ".entry-dates", ".entry-title", ".entry-link", ".entry-subtitle",
  ".entry-description", ".entry-highlights", ".list-items", ".skill", ".skill-name", ".first",
]);

/** The same document in a template's look; its content stays as it is. */
export function restyleDocument(doc: DocDocument, template: ResumeTemplate): DocDocument {
  const styles = Object.fromEntries(Object.entries(doc.styles ?? {}).filter(([selector]) => !PRESET_CLASSES.has(selector)));
  const restyled: DocDocument = { ...doc, preset: template.id };
  delete restyled.styles;
  return Object.keys(styles).length > 0 ? { ...restyled, styles } : restyled;
}
