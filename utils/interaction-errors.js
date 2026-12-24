function isExpiredInteraction(error) {
    return [10062, 40060].includes(Number(error?.code));
}
function logError(context, error) {
    if (error?.name?.startsWith('DiscordAPIError')) {
        console.error(`${context}: ${error.name} (${error.code}): ${error.message}`);
        return;
    }
    console.error(context, error?.stack || error);
}

module.exports = { isExpiredInteraction, logError };
