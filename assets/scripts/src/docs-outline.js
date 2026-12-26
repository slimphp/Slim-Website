(function ($) {
  $(window).ready(function() {
    var $outline = $('.docs-outline'); // the column on wide screens
    var $box = $('.docs-outline-box'); // the collapsed box on smaller screens
    var headings = $('.docs-content h2[id], .docs-content h3[id]').get();

    if (!$outline.length || headings.length < 2) {
      return;
    }

    function addLinks($list) {
      return $.map(headings, function(heading) {
        var $link = $('<a>').attr('href', '#' + heading.id).text($(heading).text());

        $('<li>')
          .toggleClass('docs-outline-sub', heading.tagName === 'H3')
          .append($link)
          .appendTo($list);

        return $link.get(0);
      });
    }

    var links = addLinks($outline.find('.docs-outline-links'));
    $outline.find('nav').removeAttr('hidden');

    $(addLinks($box.find('.docs-outline-links'))).click(function() {
      $box.removeAttr('open');
    });
    $box.removeAttr('hidden');

    // the open box covers the text, so close it with a click outside or the Escape key
    $(document).on('click', function(event) {
      if (!$(event.target).closest($box).length) {
        $box.removeAttr('open');
      }
    });
    $box.on('keydown', function(event) {
      if (event.which === 27 && $box.is('[open]')) {
        $box.removeAttr('open').find('summary').focus();
      }
    });

    // a heading is current once it reaches the place where its link scrolls to
    var offset = $('.navbar-fixed-top').outerHeight() + 16;
    var current = null;
    var pending = false;

    function findCurrent() {
      var page = document.documentElement;
      var index = -1;

      // the last sections can be too short to reach the top of the window
      if (window.pageYOffset > 0 && window.pageYOffset + window.innerHeight >= page.scrollHeight - 2) {
        return links[links.length - 1];
      }

      $.each(headings, function(i, heading) {
        if (heading.getBoundingClientRect().top > offset) {
          return false;
        }
        index = i;
      });

      return links[index] || null;
    }

    function update() {
      var link = findCurrent();
      pending = false;

      if (link === current) {
        return;
      }

      $(current).removeClass('active').removeAttr('aria-current');
      $(link).addClass('active').attr('aria-current', 'location');
      current = link;

      // keep the current link visible in the column, without scrolling the page
      if (link) {
        var column = $outline.get(0);
        var columnBox = column.getBoundingClientRect();
        var linkBox = link.getBoundingClientRect();

        if (linkBox.top < columnBox.top) {
          column.scrollTop -= columnBox.top - linkBox.top;
        } else if (linkBox.bottom > columnBox.bottom) {
          column.scrollTop += linkBox.bottom - columnBox.bottom;
        }
      }
    }

    $(window).on('scroll resize load', function() {
      if (!pending) {
        pending = true;
        window.requestAnimationFrame(update);
      }
    });

    update();
  });
})(jQuery);
