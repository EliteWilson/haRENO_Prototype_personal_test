(() => {
  "use strict";
  const samples = document.getElementById("samples");
  for (const template of document.querySelectorAll('template[id^="sample-"]:not(#sample-controls)')) {
    const fragment = template.content.cloneNode(true);
    const card = fragment.querySelector(".experiment");
    const target = card.querySelector("[data-brush]");
    const controls = document.getElementById("sample-controls").content.cloneNode(true);
    card.append(controls);
    const effect = card.querySelector('[name="effect"]');
    const scope = card.querySelector('[name="scope"]');
    const duration = card.querySelector('[name="duration"]');
    const delay = card.querySelector('[name="delay"]');
    const repeat = card.querySelector('[name="repeat"]');
    scope.value = target.dataset.brushScope;
    duration.value = target.dataset.brushDuration;
    delay.value = target.dataset.brushDelay || "0";
    repeat.value = target.dataset.brushRepeat;
    effect.value = target.dataset.brush;
    function update() {
      target.dataset.brush = effect.value;
      target.dataset.brushScope = scope.value;
      target.dataset.brushDuration = duration.value;
      target.dataset.brushDelay = delay.value;
      target.dataset.brushRepeat = repeat.value;
      card.querySelector(".sample-settings").textContent =
        'data-brush="' + target.dataset.brush + '" data-brush-scope="' + scope.value +
        '" data-brush-duration="' + duration.value + '" data-brush-delay="' + delay.value +
        '" data-brush-repeat="' + repeat.value + '"';
    }
    function replay() {
      update();
      target.dispatchEvent(new Event("brush:replay", { bubbles: true }));
    }
    update();
    card.querySelector(".replay").addEventListener("click", replay);
    card.querySelector(".sample-controls").addEventListener("change", replay);
    samples.append(fragment);
  }
})();
