export interface Notification {
    title: string;
    message: string;
    icon?: string;
    image?: string;
    timeout?: number;
    buttons?: NotificationButton[];
    timestamp?: number;
    deleted?: boolean;
    className?: string;
}

export interface NotificationButton {
    caption: string;
    suggested?: boolean;
}
