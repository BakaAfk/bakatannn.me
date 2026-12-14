const header = document.getElementById('header');
const infoWidget = document.getElementById('infoWidget');

// Ensure DOM is loaded before running scripts
document.addEventListener('DOMContentLoaded', function() {
  console.log('DOM loaded, initializing animations');
  
  // Apply profile backdrop URL from config
  if (typeof config !== 'undefined' && config.profile_backdrop_url) {
    document.documentElement.style.setProperty('--backdrop-url', `url("${config.profile_backdrop_url}")`);
    console.log('Profile backdrop URL applied:', config.profile_backdrop_url);
  }
  
  // Initialize scroll functionality
  initScrollEffects();

  // Click name SVG to replay handwriting animation
  const nameHeading = document.querySelector('.name-heading');
  const nameSvg = document.querySelector('.name-svg');
  if (nameHeading && nameSvg) {
    nameHeading.addEventListener('click', () => {
      nameSvg.classList.add('is-replaying');
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          nameSvg.classList.remove('is-replaying');
        });
      });
    });
  }
});

function initScrollEffects() {
  let hasAnimated = false;

  // Scroll effect for background and widgets
  window.addEventListener('scroll', () => {
    try {
      const scroll = Math.min(window.scrollY / window.innerHeight, 1);
      document.body.style.setProperty('--scroll', scroll);

      // Toggle scroll down container visibility based on scroll position
      const scrollDownContainer = document.querySelector('.scroll-down-container');
      if (scrollDownContainer) {
        if (scroll > 0.05) {
          scrollDownContainer.style.opacity = '0';
          scrollDownContainer.style.pointerEvents = 'none';
        } else {
          scrollDownContainer.style.opacity = '';
          scrollDownContainer.style.pointerEvents = '';
        }
      }

      // Trigger widget animations once when scrolled
      if (!hasAnimated && scroll >= 0) {
        hasAnimated = true;
        const widgets = document.querySelectorAll('.widget');
        widgets.forEach((widget, index) => {
          setTimeout(() => {
            widget.setAttribute('data-animated', 'true');
          }, index * 100);
        });

        // Trigger project widget animations
        const projects = document.querySelectorAll('.project');
        projects.forEach((project, index) => {
          project.style.setProperty('--project-delay', `${0.7 + (index * 0.1)}s`);
          setTimeout(() => {
            project.setAttribute('data-animated', 'true');
          }, (index + 7) * 100);
        });

        // Trigger Discord presence & new widget animations
        const extraCards = document.querySelectorAll('.display, .osu-card, .github-card, .pat-card, .mal-card');
        extraCards.forEach((card, index) => {
          setTimeout(() => {
            card.setAttribute('data-animated', 'true');
          }, 900 + (index * 100));
        });
      }

    } catch (error) {
      console.error('Scroll effect error:', error);
    }
  });
}

// Function to scroll to main content when arrow is clicked
function scrollToMain() {
  try {
    const mainContainer = document.querySelector('.main-container');
    if (mainContainer) {
      mainContainer.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    }
  } catch (error) {
    console.error('Scroll to main error:', error);
    // Fallback: simple scroll
    window.scrollTo(0, window.innerHeight);
  }
}


// Global view count functionality using Vercel API proxy
(function() {
  // Vercel API proxy endpoint (replace with your actual Vercel URL)
  const API_BASE = 'https://cntter.vercel.app/api/stats';
  
  // Format number with commas
  function formatNumber(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  // Function to hide the view count widget
  function hideViewCountWidget() {
    const viewCountWidget = document.querySelector('.view-count-fixed');
    if (viewCountWidget) {
      viewCountWidget.style.display = 'none';
    }
  }

  // Get current count
  async function getCurrentCount() {
    try {
      const response = await fetch(API_BASE);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      return data.up_count || 0;
    } catch (error) {
      console.error('Error fetching current count:', error);
      throw error;
    }
  }

  // Increment count and get new value
  async function incrementCount() {
    try {
      const response = await fetch(`${API_BASE}?action=up`);
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      console.log('API Response:', data); // Debug log
      return data.up_count || 0;
    } catch (error) {
      console.error('Error incrementing count:', error);
      throw error;
    }
  }

  // Initialize view count when DOM is loaded
  document.addEventListener('DOMContentLoaded', function() {
    const viewCountElement = document.getElementById('viewCount');
    const viewCountWidget = document.querySelector('.view-count-fixed');
    
    if (viewCountElement && viewCountWidget) {
      // Show loading state
      viewCountElement.textContent = 'Loading...';
      
      // Increment the view count when the page loads
      incrementCount()
        .then(count => {
          viewCountElement.textContent = formatNumber(count);
        })
        .catch(error => {
          console.error('Error tracking page view:', error);
          // Hide the entire view count widget if API fails
          hideViewCountWidget();
        });
    }
  });
})();