const viewpostbutton = document.getElementById("viewpostbutton");
const viewcommentbutton = document.getElementById("viewcommentbutton");

const viewuserpost = document.getElementById("viewuserpost");
const viewusercomment = document.getElementById("viewusercomment");

viewpostbutton.addEventListener("click", () => {
	viewuserpost.style.display = "block";
	viewusercomment.style.display = "none";
	
});

viewcommentbutton.addEventListener("click", () => {
	viewuserpost.style.display = "none";
	viewusercomment.style.display = "block";
	
});

function toggleComments(button) {
  const commentSection = button.parentNode.nextElementSibling;
  if (commentSection) {
    if (commentSection.style.display === "none") {
      commentSection.style.display = "block";
    } else {
      commentSection.style.display = "none";
    }
  }
}