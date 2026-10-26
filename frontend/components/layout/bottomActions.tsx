import "./bottomActions.css";

export interface BottomActionsProps {
    children?: React.ReactNode;
}

export function BottomActions({ children }: BottomActionsProps) {
    return (
        <div className="backstage-bottom-actions">
            {children}
        </div>
    );
}