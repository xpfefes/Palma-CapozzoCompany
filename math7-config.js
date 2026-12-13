// Local MathJax, explicit rendering only. No external extensions or font downloads.
window.MathJax = {
  startup: {typeset:false},
  tex: {packages:['base','ams'],maxBuffer:8192,maxMacros:1000},
  svg: {fontCache:'none'},
  options: {enableMenu:false, enableAssistiveMml:false}
};
