// Accepts absolute http(s) URLs up to 2048 characters (the same limit the frontend applies).
// Any http(s) destination is allowed on purpose: redirecting to arbitrary sites is the product.
const checkValidUrl = (url: unknown): url is string => {
    if (typeof url !== 'string' || url.length === 0 || url.length > 2048) return false;
    try {
        const convertedUrl: URL = new URL(url);
        return convertedUrl.protocol === 'http:' || convertedUrl.protocol === 'https:';
    }
    catch {
        return false;
    }
};

export default checkValidUrl;
