const aliases = {
  react: ["reactjs", "react.js"],
  "node.js": ["nodejs", "node js"],
  javascript: ["js", "ecmascript"],
  typescript: ["ts"],
  postgresql: ["postgres"],
  "spring boot": ["springboot", "spring-boot"],
  aws: ["amazon web services"],
  "rest apis": ["restful apis", "rest api", "restful api"],
  vue: ["vue.js", "vuejs"],
  kubernetes: ["k8s"],
  html: ["html5"],
  css: ["css3"],
  mongodb: ["mongo db"],
  express: ["express.js", "expressjs"],
};
const vocabulary =
  "Java|Python|SQL|MySQL|C++|C#|.NET|Redis|Docker|Git|Angular|Spring|Kafka|Linux|Microservices|Azure|GCP|Next.js|Redux|Figma|Excel|Tableau|Power BI|Pandas|Django|Flask|Kotlin|Swift|Flutter|PHP|Go|Rust|GraphQL|Jenkins|Terraform|CI/CD|JUnit|Hibernate|JPA|Maven|Tailwind CSS|Bootstrap".split(
    "|",
  );
const groups = Object.entries(aliases).map(([key, list]) => [key, ...list]);
const forms = (skill) =>
  groups.find((g) => g.includes(skill.toLowerCase())) || [skill];
export function mentions(text, skill) {
  return forms(skill).some((s) => {
    const literal = s
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .replace(/ +/g, "\\s+");
    return new RegExp(
      "(?<![\\p{L}\\p{N}_])" + literal + "(?![\\p{L}\\p{N}_+#])",
      "iu",
    ).test(text);
  });
}
export function parsed(text, skills) {
  const found = [
    ...new Set(
      [...skills, ...vocabulary, ...Object.keys(aliases)]
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s && s.length < 80 && mentions(text, s)),
    ),
  ];
  const experience = text
    .replace(/\S+@\S+|https?:\/\/\S+|(?:\+?\d[ ()-]*){10,}/gi, "[removed]")
    .slice(0, 14000);
  return { skills: found.join(", "), experience, parsed: true };
}
