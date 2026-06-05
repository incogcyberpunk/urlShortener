const checkValidUrl = (url: string): boolean => {
    try {
        const convertedUrl: URL = new URL(url.trim());
        return convertedUrl.protocol === 'http:' || convertedUrl.protocol === 'https:';
    }
    catch {
        return false;
    }
};

export default checkValidUrl;
