/** Copy, work, and projects for the site. Fill in links when you have them. */

export const sectionIds = ["home", "about", "work", "projects"] as const;

export type SectionId = (typeof sectionIds)[number];

export const nav = [
	{ id: "about", label: "About", index: "01" },
	{ id: "work", label: "Work", index: "02" },
	{ id: "projects", label: "Projects", index: "03" },
] as const satisfies readonly { id: SectionId; label: string; index: string }[];

export const titles: Record<SectionId, string> = {
	home: "Harry Webb",
	about: "About — Harry Webb",
	work: "Work — Harry Webb",
	projects: "Projects — Harry Webb",
};

export const profile = {
	first: "HArRy",
	last: "WebB",
	role: ["Software", "Engineer"] as const,
	location: "United Kingdom",
	timeZone: "Europe/London",
	availability: "Available",
};

export const about = {
	portrait: {
		src: "/me.jpg",
		width: 1575,
		height: 3174,
		alt: "Harry Webb",
	},
	lede: "Software engineer based in the UK.",
	paragraphs: [
		"In 2024 I worked at Agomi Studio on web and mobile products, with Next.js, React, React Native (Expo), TypeScript, and Node.js.",
		"I paired with designers and other developers on the interface and on keeping the code in good shape.",
	],
	stack: ["TypeScript", "React", "Next.js", "React Native", "Node.js"],
};

export const experience = [
  {
    company: "StoneRise", href: "https://www.stonerise.tech/", year: "",
    role: "Construction software",
    points: ["I worked on software at StoneRise Technology, which helps construction teams manage projects and contracts."],
  },
  {
    company: "Motech", href: "https://motech-performance.com/", year: "",
    role: "Automotive e-commerce",
    points: ["My work at Motech spans two online stores, Motech Performance and Motech Wheels."],
  },
	{
		company: "Agomi Studio",
		href: "https://agomi.studio",
		role: "Software Engineer",
		year: "2024",
		logo: {
			src: "/agomi.jpg",
			width: 200,
			height: 200,
			alt: "Agomi Studio",
		},
		points: [
			"Worked on web applications and mobile apps with Next.js, React, React Native (Expo), TypeScript, and Node.js.",
			"Collaborated with designers and other developers on user interfaces and code quality.",
		],
	},
];

export const projects = [
  {
    slug: "holographic-react", headline: "Light as an input",
    essay: [
      "A sheet of foil can look almost black until you tilt it. Then a narrow band of colour crosses the surface and disappears just as quickly. The interesting part is how precisely that change follows your hand.",
      "On a screen, the pointer can stand in for that tilt. Moving slowly lets you trace a reflection across the artwork. Moving back lets you find the same highlight again. That small sense of control is what gives a flat image a material quality.",
      "Holographic React packages the effect for reuse. The React component fits into an interface, while the standalone WebGL renderer lets the same treatment live outside React."
],
    name: "Holographic React", href: "https://holographic.harrywebb.com/",
    repo: "https://github.com/harrywebb21/holographic-react",
    description: "An interactive foil effect for React, with a standalone WebGL renderer.",
    image: { src: "/projects/foil.svg", width: 512, height: 512, alt: "Iridescent foil study" },
  },
  {
    slug: "motech-performance", headline: "Finding the right part",
    essay: [
      "Two cars can share a badge and still need different parts. For someone shopping for an upgrade, the first question is often very specific. Will this work on my car?",
      "That question shapes how I think about automotive commerce. A photograph can explain the finish of a component immediately, but the details that determine compatibility often live in a model designation or a few words of product copy. Both deserve attention.",
      "Motech Performance is the broader of my two Motech storefront projects. Where the wheels site concentrates on one part of a build, Performance brings different kinds of upgrades together."
],
    name: "Motech Performance", href: "https://motech-performance.com/",
    description: "An online store for automotive performance parts and upgrades.",
    image: { src: "/projects/motech.png", width: 1926, height: 650, alt: "Motech Performance" },
  },
  {
    slug: "motech-wheels", headline: "The shape of a build",
    essay: [
      "A wheel changes how the whole car reads. The gap between spokes exposes the brakes. The depth of the face changes the apparent stance. Even a subtle change of finish can make the same design look lighter or heavier.",
      "That makes wheels an interesting subject for a dedicated storefront. A close view helps someone judge the machining and finish. A wider view answers a different question about proportion. How does that wheel sit against the body of the car?",
      "M-W brings together flow-formed, forged and two-piece designs. The range gives fitment and construction a place alongside the visual character of each wheel."
],
    name: "Motech Wheels", href: "https://motechwheels.com/",
    description: "A dedicated storefront for aftermarket wheels.",
    image: { src: "/projects/mw.png", width: 1500, height: 1000, alt: "M-W Wheels" },
  },
	{
		slug: "moodsify", headline: "A portrait in repeat plays",
    essay: [
      "Ask someone what they listen to and they might name a favourite artist. Look at their most played tracks and a different story can emerge. A single song on repeat can outweigh an entire catalogue.",
      "Moodsify visualises Spotify listening data through tracks, artists and albums. Each gives a different sense of scale. A track captures a particular fixation, an artist connects several records, and an album brings individual songs back into their original context.",
      "The most personal part of that portrait is often the surprise. A familiar title can bring back a journey, a room or a stretch of time that the play count alone could never describe."
],
    name: "Moodsify", href: "https://moodsify.online/", description: "A visual portrait of your Spotify listening history.",
		image: { src: "/projects/moodsify.jpg", width: 1000, height: 1000, alt: "Moodsify" },
	},
	{
		slug: "meshed", headline: "A modelling space in a browser tab",
    essay: [
      "An idea for a shape can start with a very small question. What happens if this edge moves outward, or that surface catches the light at a different angle? The quickest way to answer is often to make the change and look.",
      "Meshed puts a 3D modelling workspace in the browser. Creating and editing a model in the same place keeps that loop short. A change that looks right from one angle can be reconsidered from another while the idea is still fresh.",
      "Export matters just as much as the first edit. It gives the model a life beyond the tab where it began and lets the browser serve as one step in a larger creative process."
],
    name: "Meshed", href: "https://meshed.art/", description: "Create, edit and export 3D models in the browser.",
		image: { src: "/projects/meshed.jpg", width: 300, height: 300, alt: "Meshed" },
	},
];

export function pathFor(section: SectionId) {
	return section === "home" ? "/" : `/${section}`;
}

export function sectionFromPath(pathname: string): SectionId {
	const cleaned = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
	const segment = cleaned.split("/").filter(Boolean)[0];
	if (segment === "about" || segment === "work" || segment === "projects") return segment;
	return "home";
}
