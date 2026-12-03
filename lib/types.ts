export type ShareRole = "VIEW" | "EDIT";

export interface DocShare {
    userEmail: string;
    role: ShareRole;
}

export interface DocumentItem {
    id: string;
    title: string;
    content: string;
    ownerEmail: string;
    shares: DocShare[];
    updatedAt: string;
    createdAt: string;
}

export const DEMO_USERS = [
    { email: "nikita@ajaia-demo.local", label: "Nikita (Owner)" },
    { email: "reviewer@ajaia-demo.local", label: "Reviewer (Collaborator)" },
];