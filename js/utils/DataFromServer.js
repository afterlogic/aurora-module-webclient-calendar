'use strict'

const
	TextUtils = require('%PathToCoreWebclientModule%/js/utils/Text.js'),
	Types = require('%PathToCoreWebclientModule%/js/utils/Types.js'),
	CDateModel = require('%PathToCoreWebclientModule%/js/models/CDateModel.js')

const formattingTags = new Set([
	'a', 'b', 'blockquote', 'br', 'code', 'del', 'div', 'em',
	'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'li', 'ol', 'p', 'pre',
	's', 'small', 'span', 'strike', 'strong', 'sub', 'sup', 'u', 'ul',
])

function getSafeLinkHref(value) {
	const href = Types.pString(value).trim()
	return /^(?:(?:https?|ftp):\/\/|(?:mailto|tel):)/i.test(href) ? href : ''
}

function copyFormatting(source, destination) {
	for (const node of source.childNodes) {
		if (node.nodeType === Node.TEXT_NODE) {
			destination.appendChild(document.createTextNode(node.data))
		} else if (node.namespaceURI === 'http://www.w3.org/1999/xhtml' && formattingTags.has(node.localName)) {
			const href = node.localName === 'a' ? getSafeLinkHref(node.getAttribute('href')) : ''
			if (node.localName === 'a' && !href) {
				copyFormatting(node, destination)
				continue
			}
			const element = document.createElement(node.localName)
			if (href) {
				element.setAttribute('href', href)
				element.setAttribute('target', '_blank')
				element.setAttribute('rel', 'noopener noreferrer')
			}
			copyFormatting(node, element)
			destination.appendChild(element)
		}
	}
}

function sanitizeFormatting(html) {
	// Parse in an inert template and serialize only newly created, allowlisted nodes.
	const source = document.createElement('template')
	source.innerHTML = html
	const destination = document.createElement('div')
	copyFormatting(source.content, destination)
	return destination.innerHTML
}

module.exports = {
	getSafeLinkHref,
	sanitizeFormatting,

	parseDescriptionLocation(rawValue) {
		const preparedValue = Types.pString(rawValue).replace(/\\n/g, '\n').replace(/\r/g, '')
		const html = TextUtils.isHtml(preparedValue)
			? preparedValue.replace(/\n/g, '<br />')
			: TextUtils.plainToHtml(preparedValue, true)
		return sanitizeFormatting(html)
	},

	getDateTimeObject(inputDate) {
		const date = new Date(Types.pString(inputDate))
		const oDateModel = new CDateModel()
		oDateModel.parse(date.getTime() / 1000)

		return oDateModel
	},
}
