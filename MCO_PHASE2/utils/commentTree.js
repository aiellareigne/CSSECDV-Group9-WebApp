const buildCommentTree = (comments) => {

    const commentMap = new Map();

    for (const comment of comments) {

        commentMap.set(String(comment._id), {
            ...comment,
            comments: []
        });
    }

    const rootComments = [];

    for (const comment of comments) {

        const node = commentMap.get(
            String(comment._id)
        );

        const parent = comment.parent_comment_id
            ? commentMap.get(
                String(comment.parent_comment_id)
            )
            : null;

        if (parent) {
            parent.comments.push(node);
        } else {
            rootComments.push(node);
        }
    }

    return rootComments;
};

module.exports = buildCommentTree;