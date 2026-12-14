const userid = config.userid;
let acts = [];

const getPfpUrl = (id, discrim, avatar) => {
    if(avatar && avatar !== null) {
        return `https://cdn.discordapp.com/avatars/${id}/${avatar}.png`;
    }
    if(discrim && discrim !== null && discrim !== "0") {
        return `https://cdn.discordapp.com/embed/avatars/${parseInt(discrim) % 5}.png`;
    }
    return `https://cdn.discordapp.com/embed/avatars/${id.substr(id.length - 1)}.png`;
}

let title = "loading...";
let titlei = 1;
let wait = 0;


const load = () => {
    // backdrop from config
    const root = document.querySelector(":root");
    root.style.setProperty("--backdrop-url", `url("${config.profile_backdrop_url}")`);
    // init avatar in case it doesn't work
    const avaElem = document.getElementById("avatar");
    avaElem.src = getPfpUrl(userid, undefined, undefined);
    // view user button redirect
    const viewElem = document.getElementById("viewuser");
    viewElem.href = `https://discord.com/users/${userid}`;
    console.log("Page init");
    
    lanyard({
        userId: userid,
        socket: true,
        onPresenceUpdate: update
    });
    console.log("Lanyard init");
}

const update = data => {
    acts = data.activities;
    console.log(data);
    draw(data);
}

const extractExternalUrl = (image) => {
    if (!image || !image.startsWith("mp:external/")) return "";
    const httpsMatch = image.match(/\/https\/(.+)$/);
    if (httpsMatch) return `https://${httpsMatch[1]}`;
    const httpMatch = image.match(/\/http\/(.+)$/);
    if (httpMatch) return `http://${httpMatch[1]}`;
    return "";
};

const resolveActivityImage = (image, applicationId) => {
    if (!image) {
        return applicationId ? `https://dcdn.dstn.to/app-icons/${applicationId}.png` : "";
    }
    if (image.startsWith("mp:")) {
        return `https://media.discordapp.net/${image.slice(3)}`;
    }
    if (image.startsWith("spotify:")) {
        return `https://i.scdn.co/image/${image.slice(8)}`;
    }
    if (image.startsWith("https://") || image.startsWith("http://")) {
        return image;
    }
    if (applicationId) {
        return `https://cdn.discordapp.com/app-assets/${applicationId}/${image}.png`;
    }
    return "";
};

const draw = data => {
    if(title === "loading...") title = `${data.discord_user.username}'s discord status`; 
    const displayNameElem = document.getElementById("display");
    displayNameElem.innerText = data.discord_user.global_name;

    const nameElem = document.getElementById("username");
    nameElem.innerText = data.discord_user.username;

    const statusElem = document.getElementById("status");
    const statusEmojiElem = document.getElementById("status-emoji");
    const statusTextElem = document.getElementById("status-text");
    
    const avaElem = document.getElementById("avatar");
    avaElem.src = getPfpUrl(data.discord_user.id, data.discord_user.discrim, data.discord_user.avatar);
    
    const userinfo = document.getElementById("margin");
    const actsWrapper = document.querySelector(".activities");
    let toRemove = [];
    actsWrapper.childNodes.forEach(node => {
        if(acts.filter(act => act.id == node).length === 0) toRemove.push(node);
    });
    toRemove.forEach(node => actsWrapper.removeChild(node));

    acts.forEach(act => {
        if(act.type === 4) {
            if(act.state || act.emoji) {
                statusTextElem.innerText = `${act.state ? act.state : ""}`;
                if(act.emoji && act.emoji.id) {
                    statusEmojiElem.src = `https://cdn.discordapp.com/emojis/${act.emoji.id}`;
                    statusEmojiElem.alt = " ";
                    statusEmojiElem.style.display = "inline";
                } else {
                    // Hide emoji element when no emoji is present
                    statusEmojiElem.style.display = "none";
                    statusEmojiElem.src = "";
                    statusEmojiElem.alt = "";
                }
            } else {
                statusElem.innerText = "";
                // Hide emoji when no status
                statusEmojiElem.style.display = "none";
                statusEmojiElem.src = "";
                statusEmojiElem.alt = "";
            }
        } else {
            const isSpotify = act.id === "spotify:1" && data.spotify;

            // <div class="activity" id="00">
            const actElem = document.createElement("div");
            actElem.classList.add("activity");
            actElem.id = act.id;

            // <div class="act-images">
            const actImageWrapper = document.createElement("div");
            actImageWrapper.classList.add("act-images");
            
            // <img class="largeimage" draggable="false" width="64" height="64" src="" />
            const largeImageElem = document.createElement("img");
            largeImageElem.classList.add("largeimage");
            largeImageElem.draggable = false;
            largeImageElem.width = largeImageElem.height = 64;
            largeImageElem.alt = act.assets?.large_text || act.name || "";

            const rawLarge = act.assets?.large_image;
            const largeSrc = (isSpotify && data.spotify.album_art_url)
                ? data.spotify.album_art_url
                : resolveActivityImage(rawLarge, act.application_id);

            if (largeSrc) {
                largeImageElem.src = largeSrc;
                let largeFallbackStep = 0;
                largeImageElem.addEventListener("error", () => {
                    if (largeFallbackStep === 0) {
                        largeFallbackStep = 1;
                        const directUrl = extractExternalUrl(rawLarge);
                        if (directUrl && largeImageElem.src !== directUrl) {
                            largeImageElem.src = directUrl;
                            return;
                        }
                    }
                    if (largeFallbackStep <= 1) {
                        largeFallbackStep = 2;
                        const appIconUrl = act.application_id ? `https://dcdn.dstn.to/app-icons/${act.application_id}.png` : "";
                        if (appIconUrl && largeImageElem.src !== appIconUrl) {
                            largeImageElem.src = appIconUrl;
                            return;
                        }
                    }
                    largeImageElem.style.display = "none";
                });
                actImageWrapper.appendChild(largeImageElem);
            }

            if (isSpotify || act.assets?.small_image) {
                // <img class="smallimage" draggable="false" width="32" height="32" src="" />
                const smallImageElem = document.createElement("img");
                smallImageElem.classList.add("smallimage");
                smallImageElem.draggable = false;
                smallImageElem.width = smallImageElem.height = 32;
                smallImageElem.alt = act.assets?.small_text || "";

                const rawSmall = act.assets?.small_image;
                const smallSrc = isSpotify
                    ? "https://upload.wikimedia.org/wikipedia/commons/8/84/Spotify_icon.svg"
                    : resolveActivityImage(rawSmall, act.application_id);

                if (smallSrc) {
                    smallImageElem.src = smallSrc;
                    let smallTriedFallback = false;
                    smallImageElem.addEventListener("error", () => {
                        if (!smallTriedFallback) {
                            smallTriedFallback = true;
                            const directUrl = extractExternalUrl(rawSmall);
                            if (directUrl && smallImageElem.src !== directUrl) {
                                smallImageElem.src = directUrl;
                                return;
                            }
                        }
                        smallImageElem.style.display = "none";
                    });
                    actImageWrapper.appendChild(smallImageElem);
                }
            }

            // add class="act-images" to class="activity"
            actElem.appendChild(actImageWrapper);

            // <span class="act-name">placeholder name</span>
            const nameSpan = document.createElement("span");
            nameSpan.classList.add("act-name");
            // <span class="act-details">placeholder details</span>
            const detailsSpan = document.createElement("span");
            detailsSpan.classList.add("act-details");
            // <span class="act-state">placeholder state</span>
            const stateSpan = document.createElement("span");
            stateSpan.classList.add("act-state");
            
            if(isSpotify) {
                nameSpan.innerText = `${data.spotify.song}`;
                detailsSpan.innerText = `on ${data.spotify.album}`;
                stateSpan.innerText = `by ${data.spotify.artist}`;
            } else {
                nameSpan.innerText = act.name ? act.name : "";
                let fallbackTimestamp = "";
                if(act.timestamps && act.timestamps.start) {
                    const start = act.timestamps.start;
                    const exp_time = Math.floor(Date.now() / 1000);
                    const diff = (exp_time * 1000) - start;
                    fallbackTimestamp = formatTime(diff) || "";
                }
                detailsSpan.innerText = act.details ? act.details : fallbackTimestamp;
                stateSpan.innerText = act.state ? act.state : "";
            }
            
            actElem.appendChild(nameSpan);
            actElem.appendChild(detailsSpan);
            actElem.appendChild(stateSpan);

            // add class="activity" to activities
            actsWrapper.appendChild(actElem);
        }
    });

    userinfo.style.marginBottom = actsWrapper.children.length === 0 ? "0" : "1em";
}

const formatTime = (ms) => {
    const seconds = Math.floor((ms / 1000) % 60);
    const minutes = Math.floor((ms / 1000 / 60) % 60);
    const hours = Math.floor((ms / 1000 / 3600) % 60);

    if(hours > 0) {
        return `for ${hours} hour(s)`;
    }
    if(minutes > 0) {
        return `for ${minutes} minute(s)`;
    }
    if(seconds > 0) {
        return `for ${seconds} second(s)`;
    }
}

// start the websocket to automatically fetch the new details on presence update
window.addEventListener("load", load);