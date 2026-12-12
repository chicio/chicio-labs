import { topics } from "@/lib/content/data-structures-and-algorithms/data-structures-and-algorithms";
import { FC } from "react";
import { InternalLink } from "@/components/features/design-system-next/internal-link";

export const Topics: FC = () => {
    const allTopics = topics.list();

    return (
        <div id="test" className="table-wrapper">
            <table>
                <thead>
                    <tr>
                        <th className="w-2/5">Topic</th>
                        <th>Description</th>
                    </tr>
                </thead>
                <tbody>
                    {allTopics.map((topic) => (
                        <tr key={topic.slug.formatted}>
                            <td className="w-2/5">
                                <InternalLink to={topic.slug.formatted} prefetch="hover">
                                    <strong>{topic.frontmatter.title}</strong>
                                </InternalLink>
                            </td>
                            <td>{topic.frontmatter.description}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};
