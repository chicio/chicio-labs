import { labs } from "@/types/configuration/labs";
import { authors } from "@/types/content/author";

export const personProfile = {
    jobTitle: authors.fabrizio_duroni.role!,
    worksFor: {
        name: "lastminute.com group",
        url: "https://lmgroup.lastminute.com/",
    },
    alumniOf: {
        name: "Milano-Bicocca University",
    },
    image: authors.fabrizio_duroni.imageLarge,
    otherProfiles: [labs.url],
    knowsAbout: [
        "iOS",
        "Swift",
        "Android",
        "Kotlin",
        "React Native",
        "React",
        "TypeScript",
        "Spring Boot",
        "computer graphics",
        "software architecture",
        "AI-assisted software engineering",
        "data structures and algorithms",
    ],
};
