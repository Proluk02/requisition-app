import { ImgHTMLAttributes } from 'react';

export default function ApplicationLogo({
    className = 'w-14 h-14',
    alt = 'Logo Bon Pasteur Kolwezi',
    ...props
}: ImgHTMLAttributes<HTMLImageElement>) {
    return (
        <img
            src="/assets/images/logo.png"
            alt={alt}
            className={`object-contain ${className}`}
            {...props}
        />
    );
}