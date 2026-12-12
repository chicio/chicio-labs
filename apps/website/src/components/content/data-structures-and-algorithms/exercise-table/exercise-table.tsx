import { Content } from "@/types/content/content";
import { ExerciseMetadata } from "@/types/content/data-structures-and-algorithms";
import { FC } from "react";
import { InternalLink } from "@/components/features/design-system-next/internal-link";
import { Markdown } from "matrix-design-system/markdown";
import { difficultyColor } from "./difficulty-color";

interface ExerciseTableProps {
    exercises: Content<ExerciseMetadata>[];
    markdownId: string;
}

export const ExerciseTable: FC<ExerciseTableProps> = ({ exercises, markdownId }) => (
    <div className="table-wrapper">
        <table>
            <thead>
                <tr>
                    <th className="w-2/5">Exercise</th>
                    <th>Difficulty</th>
                    <th>Description</th>
                </tr>
            </thead>
            <tbody>
                {exercises.map((exercise) => (
                    <tr key={exercise.slug.formatted}>
                        <td className="w-2/5">
                            <InternalLink to={exercise.slug.formatted} prefetch="hover">
                                <strong>{exercise.frontmatter.title}</strong>
                            </InternalLink>
                        </td>
                        <td>
                            <span
                                className={`font-semibold ${difficultyColor[exercise.frontmatter.metadata?.difficulty ?? "Easy"]}`}
                            >
                                {exercise.frontmatter.metadata?.difficulty}
                            </span>
                        </td>
                        <td>
                            <Markdown content={exercise.frontmatter.description} id={`${markdownId}-description`} />
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
);
